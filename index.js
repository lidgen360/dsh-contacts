/** Host half of the contacts bundle: the contact base (SQLite), its HTTP face, and the agent tool. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/** Maximum page a client may request at once. */
const MAX_LIMIT = 500
/** Default page size. */
const DEFAULT_LIMIT = 100
/** Filters accepted by the list endpoint. */
const STATUSES = ['live', 'deleted']

/**
 * Absolute path of the contact base. It is business data of the workspace, not
 * plugin-owned UI state: the same file is written by `ops/contacts/import_telegram.py`
 * and read here.
 * @returns the SQLite file path.
 */
export function databasePath() {
  if (typeof process.env.DSH_CONTACTS_DB === 'string' && process.env.DSH_CONTACTS_DB !== '') {
    return process.env.DSH_CONTACTS_DB
  }
  const home = process.env.HOME || ''
  const candidates = [
    join(home, 'Sites', 'ops', 'contacts', 'base.db'),
    join(home, 'ops', 'contacts', 'base.db'),
  ]
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

/** @returns true when `value` is a plain record. */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @returns a trimmed string or ''. */
function text(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/**
 * Thin synchronous client of the contact base. The base is small (thousands of
 * rows) and read-mostly; one connection with a busy timeout is enough.
 */
export class ContactBase {
  constructor(file = databasePath()) {
    this.file = file
    this.db = null
  }

  /** Lazily open the database. @returns the connection. */
  connection() {
    if (this.db !== null) return this.db
    if (!existsSync(this.file)) throw new Error(`база контактов не найдена: ${this.file}`)
    const db = new DatabaseSync(this.file)
    db.exec('PRAGMA busy_timeout = 3000')
    this.db = db
    return db
  }

  /** Re-open after the file was replaced by an import. */
  reopen() {
    if (this.db !== null) {
      try { this.db.close() } catch { /* already closed */ }
      this.db = null
    }
    return this.connection()
  }

  /** @returns the tags catalog with contact counts. */
  tags() {
    return this.connection()
      .prepare('SELECT t.slug, t.title, t.color, COUNT(ct.contact_id) AS count FROM tags t'
        + ' LEFT JOIN contact_tags ct ON ct.tag = t.slug GROUP BY t.slug ORDER BY count DESC, t.title')
      .all()
      .map((row) => ({ slug: row.slug, title: row.title, color: row.color, count: Number(row.count) }))
  }

  /** @returns the chat sources with membership counts. */
  sources() {
    return this.connection()
      .prepare('SELECT s.id, s.kind, s.external_id, s.title, s.added_by, s.added_at, s.fetched_at,'
        + ' s.members_total, s.live_total, s.deleted_total, s.archive, COUNT(m.contact_id) AS count'
        + ' FROM sources s LEFT JOIN memberships m ON m.source_id = s.id'
        + ' GROUP BY s.id ORDER BY count DESC, s.title')
      .all()
      .map((row) => ({
        id: row.id,
        kind: row.kind,
        externalId: row.external_id,
        title: row.title,
        addedBy: row.added_by,
        addedAt: row.added_at,
        fetchedAt: row.fetched_at,
        membersTotal: Number(row.members_total ?? 0),
        liveTotal: Number(row.live_total ?? 0),
        deletedTotal: Number(row.deleted_total ?? 0),
        archive: row.archive,
        count: Number(row.count),
      }))
  }

  /** @returns headline counters for the page header. */
  stats() {
    const db = this.connection()
    const one = (sql, ...params) => Number(db.prepare(sql).get(...params).count ?? 0)
    return {
      contacts: one('SELECT COUNT(*) AS count FROM contacts'),
      live: one("SELECT COUNT(*) AS count FROM contacts WHERE status = 'live'"),
      deleted: one("SELECT COUNT(*) AS count FROM contacts WHERE status = 'deleted'"),
      withUsername: one("SELECT COUNT(*) AS count FROM contacts WHERE username IS NOT NULL AND username <> ''"),
      withNote: one("SELECT COUNT(*) AS count FROM contacts WHERE note <> ''"),
      tagged: one('SELECT COUNT(DISTINCT contact_id) AS count FROM contact_tags'),
      sources: one('SELECT COUNT(*) AS count FROM sources'),
      dbFile: this.file,
    }
  }

  /**
   * Filtered, sorted, paginated contact page.
   * @param query - untrusted query object (from the route or the tool).
   * @returns `{ total, items, limit, offset }`.
   */
  list(query = {}) {
    const db = this.connection()
    const where = []
    const params = []
    const q = text(query.q, 120)
    if (q !== '') {
      const like = `%${q.replace(/[%_]/g, (ch) => `\\${ch}`)}%`
      where.push("(c.display_name LIKE ? ESCAPE '\\' OR c.username LIKE ? ESCAPE '\\'"
        + " OR c.first_name LIKE ? ESCAPE '\\' OR c.last_name LIKE ? ESCAPE '\\'"
        + " OR c.tg_id LIKE ? ESCAPE '\\')")
      params.push(like, like, like, like, like)
    }
    const status = text(query.status)
    if (STATUSES.includes(status)) {
      where.push('c.status = ?')
      params.push(status)
    }
    if (query.hasUsername === true || query.hasUsername === '1' || query.hasUsername === 'true') {
      where.push("c.username IS NOT NULL AND c.username <> ''")
    }
    const source = text(query.source)
    if (source !== '') {
      where.push('EXISTS (SELECT 1 FROM memberships m WHERE m.contact_id = c.id AND m.source_id = ?)')
      params.push(source)
    }
    const tag = text(query.tag)
    if (tag !== '') {
      where.push('EXISTS (SELECT 1 FROM contact_tags ct WHERE ct.contact_id = c.id AND ct.tag = ?)')
      params.push(tag)
    }
    const whereSql = where.length === 0 ? '' : ` WHERE ${where.join(' AND ')}`
    const total = Number(db.prepare(`SELECT COUNT(*) AS count FROM contacts c${whereSql}`).get(...params).count ?? 0)

    const sort = text(query.sort, 40) || 'joined'
    const orderSql = {
      joined: 'm.join_date IS NULL, m.join_date DESC, c.display_name COLLATE NOCASE',
      name: 'c.display_name IS NULL, c.display_name COLLATE NOCASE',
      username: 'c.username IS NULL, c.username COLLATE NOCASE',
      status: 'c.status DESC, c.display_name COLLATE NOCASE',
      premium: 'c.premium DESC, c.display_name COLLATE NOCASE',
    }[sort] ?? 'm.join_date IS NULL, m.join_date DESC, c.display_name COLLATE NOCASE'

    const limit = Math.min(MAX_LIMIT, Math.max(1, Number(query.limit) || DEFAULT_LIMIT))
    const offset = Math.max(0, Number(query.offset) || 0)
    const items = db.prepare(
      'SELECT c.id, c.tg_id, c.username, c.first_name, c.last_name, c.display_name, c.status,'
      + ' c.premium, c.verified, c.bot, c.note, m.join_date, m.source_id, s.title AS source_title'
      + ` FROM contacts c LEFT JOIN memberships m ON m.contact_id = c.id`
      + ' LEFT JOIN sources s ON s.id = m.source_id'
      + whereSql
      + ` ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
    ).all(...params, limit, offset)

    const ids = items.map((row) => Number(row.id))
    const tagsByContact = new Map()
    if (ids.length > 0) {
      const marks = db.prepare(
        `SELECT contact_id, tag FROM contact_tags WHERE contact_id IN (${ids.map(() => '?').join(',')})`,
      ).all(...ids)
      for (const mark of marks) {
        const key = Number(mark.contact_id)
        if (!tagsByContact.has(key)) tagsByContact.set(key, [])
        tagsByContact.get(key).push(mark.tag)
      }
    }
    return {
      total,
      limit,
      offset,
      items: items.map((row) => rowToContact(row, tagsByContact.get(Number(row.id)) ?? [])),
    }
  }

  /** @returns one contact with tags, membership and note, or null. */
  get(id) {
    const db = this.connection()
    const row = db.prepare(
      'SELECT c.id, c.tg_id, c.username, c.first_name, c.last_name, c.display_name, c.status,'
      + ' c.premium, c.verified, c.bot, c.note, m.join_date, m.source_id, s.title AS source_title'
      + ' FROM contacts c LEFT JOIN memberships m ON m.contact_id = c.id'
      + ' LEFT JOIN sources s ON s.id = m.source_id WHERE c.id = ?',
    ).get(Number(id))
    if (row === undefined) return null
    const tags = db.prepare('SELECT tag FROM contact_tags WHERE contact_id = ? ORDER BY tag').all(Number(id))
      .map((mark) => mark.tag)
    return rowToContact(row, tags)
  }

  /** Set the free-form note of a contact. */
  setNote(id, note) {
    this.connection().prepare('UPDATE contacts SET note = ?, updated_at = ? WHERE id = ?')
      .run(text(note, 4000), new Date().toISOString(), Number(id))
    return this.get(id)
  }

  /** Add one tag to a contact; the tag must exist in the catalog. */
  addTag(id, tag) {
    const db = this.connection()
    const known = db.prepare('SELECT slug FROM tags WHERE slug = ?').get(text(tag, 60))
    if (known === undefined) throw new Error(`неизвестная метка: ${tag}`)
    db.prepare('INSERT INTO contact_tags(contact_id, tag, source_id, assigned_by, assigned_at)'
      + " VALUES(?,?,NULL,'@tim',?) ON CONFLICT(contact_id, tag) DO NOTHING")
      .run(Number(id), known.slug, new Date().toISOString())
    return this.get(id)
  }

  /** Remove one tag from a contact. */
  removeTag(id, tag) {
    this.connection().prepare('DELETE FROM contact_tags WHERE contact_id = ? AND tag = ?')
      .run(Number(id), text(tag, 60))
    return this.get(id)
  }

  /** Tag every member of one source at once. @returns the number of contacts touched. */
  tagSource(sourceId, tag) {
    const db = this.connection()
    const known = db.prepare('SELECT slug FROM tags WHERE slug = ?').get(text(tag, 60))
    if (known === undefined) throw new Error(`неизвестная метка: ${tag}`)
    const rows = db.prepare('SELECT contact_id FROM memberships WHERE source_id = ?').all(text(sourceId, 120))
    const stamp = new Date().toISOString()
    const insert = db.prepare('INSERT INTO contact_tags(contact_id, tag, source_id, assigned_by, assigned_at)'
      + " VALUES(?,?,?,'@tim',?) ON CONFLICT(contact_id, tag) DO NOTHING")
    let touched = 0
    db.exec('BEGIN')
    try {
      for (const row of rows) {
        const result = insert.run(Number(row.contact_id), known.slug, text(sourceId, 120), stamp)
        touched += Number(result.changes ?? 0)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return { source: text(sourceId, 120), tag: known.slug, members: rows.length, touched }
  }

  /** Add a contact manually (a lead met outside a chat archive). */
  addContact(input = {}) {
    const db = this.connection()
    const tgId = text(input.tgId, 40)
    if (tgId === '') throw new Error('нужен tgId (числовой id Telegram)')
    const stamp = new Date().toISOString()
    const exists = db.prepare('SELECT id FROM contacts WHERE tg_id = ?').get(tgId)
    if (exists !== undefined) throw new Error(`контакт с tg_id ${tgId} уже есть`)
    const result = db.prepare(
      'INSERT INTO contacts(tg_id, username, first_name, last_name, display_name, status, note,'
      + ' created_at, updated_at) VALUES(?,?,?,?,?,? ,?,?,?)',
    ).run(tgId, text(input.username, 80).replace(/^@/, '') || null, null, null,
      text(input.displayName, 200) || null, 'live', text(input.note, 4000), stamp, stamp)
    const tag = text(input.tag, 60)
    if (tag !== '') this.addTag(Number(result.lastInsertRowid), tag)
    return this.get(Number(result.lastInsertRowid))
  }
}

/** @returns a contact row in the wire shape. */
function rowToContact(row, tags) {
  const displayName = row.display_name
    || [row.first_name, row.last_name].filter(Boolean).join(' ')
    || 'Удалённый аккаунт'
  return {
    id: Number(row.id),
    tgId: row.tg_id,
    username: row.username,
    displayName,
    firstName: row.first_name,
    lastName: row.last_name,
    status: row.status,
    premium: Boolean(row.premium),
    verified: Boolean(row.verified),
    bot: Boolean(row.bot),
    note: row.note ?? '',
    tags,
    sourceId: row.source_id ?? null,
    sourceTitle: row.source_title ?? null,
    joinDate: row.join_date ?? null,
  }
}

/** Read and parse a JSON request body. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 64 * 1024) { reject(new Error('too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** Attach the contact-base routes to the web server. */
function handleRequest(base, req, res, url) {
  const send = (status, payload) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(payload))
  }
  try {
    if (req.method === 'GET' && url.pathname === '/api/contacts/meta') {
      return send(200, {
        ok: true,
        stats: base.stats(),
        tags: base.tags(),
        sources: base.sources(),
      })
    }
    if (req.method === 'GET' && url.pathname === '/api/contacts/list') {
      const query = Object.fromEntries(url.searchParams.entries())
      return send(200, { ok: true, ...base.list(query) })
    }
    if (req.method === 'GET' && url.pathname === '/api/contacts/get') {
      const contact = base.get(url.searchParams.get('id'))
      return contact === null ? send(404, { ok: false, error: 'контакт не найден' }) : send(200, { ok: true, contact })
    }
    if (req.method === 'POST' && url.pathname === '/api/contacts/action') {
      return readBody(req).then((body) => {
        let parsed = {}
        try { parsed = JSON.parse(body || '{}') } catch { return send(400, { ok: false, error: 'bad json' }) }
        if (!isRecord(parsed)) return send(400, { ok: false, error: 'bad json' })
        const action = text(parsed.action, 40)
        const id = parsed.id
        if (action === 'note') return send(200, { ok: true, contact: base.setNote(id, parsed.text) })
        if (action === 'tag') return send(200, { ok: true, contact: base.addTag(id, parsed.tag) })
        if (action === 'untag') return send(200, { ok: true, contact: base.removeTag(id, parsed.tag) })
        if (action === 'tagSource') return send(200, { ok: true, ...base.tagSource(parsed.source, parsed.tag) })
        if (action === 'add') return send(200, { ok: true, contact: base.addContact(parsed) })
        if (action === 'refresh') {
          base.reopen()
          return send(200, { ok: true, stats: base.stats() })
        }
        return send(400, { ok: false, error: 'unknown action' })
      }).catch((error) => send(400, { ok: false, error: String(error?.message ?? error) }))
    }
    return send(404, { ok: false, error: 'not found' })
  } catch (error) {
    return send(500, { ok: false, error: String(error?.message ?? error) })
  }
}

/** Host plugin entry. */
export function apply(ctx) {
  const base = new ContactBase()

  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => scope.webServer.register({
      kind: 'prefix',
      path: '/api/contacts',
      handler: (req, res) => {
        const host = req.headers.host ?? 'localhost'
        const url = new URL(req.url ?? '/', `http://${host}`)
        handleRequest(base, req, res, url)
      },
    }), 'contacts: contact base route')
  })

  ctx.inject(['tools'], (scope) => {
    scope.effect(() => scope.tools.register({
      name: 'contacts',
      description: 'База контактов (ops/contacts/base.db): люди из Telegram-чатов с метками (маркетолог, seo, наш аккаунт) и заметками. Читай и правь базу: list/get/note/tag/untag/tagSource/sources/stats/add. Телефоны не хранятся, массовых рассылок нет.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'get', 'note', 'tag', 'untag', 'tagSource', 'sources', 'stats', 'add'],
            description: 'Что сделать с базой.',
          },
          id: { type: 'number', description: 'id контакта для get/note/tag/untag.' },
          q: { type: 'string', description: 'Поиск по имени, @username, Telegram id.' },
          source: { type: 'string', description: 'id источника-чата (см. action=sources).' },
          tag: { type: 'string', description: 'Метка: marketolog | seo | our-account.' },
          status: { type: 'string', enum: ['live', 'deleted'], description: 'Живой или удалённый аккаунт.' },
          hasUsername: { type: 'boolean', description: 'Только те, кому можно написать (@username есть).' },
          sort: { type: 'string', enum: ['joined', 'name', 'username', 'status', 'premium'], description: 'Порядок.' },
          limit: { type: 'number', description: 'Размер страницы, до 500.' },
          offset: { type: 'number', description: 'Смещение страницы.' },
          text: { type: 'string', description: 'Текст заметки для action=note.' },
          tgId: { type: 'string', description: 'Telegram id нового контакта для action=add.' },
          username: { type: 'string', description: '@username нового контакта.' },
          displayName: { type: 'string', description: 'Имя нового контакта.' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object' },
        render(args, value) {
          const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
          return [{ type: 'text', text: text === undefined ? '' : text }]
        },
      },
      async execute(args) {
        const input = isRecord(args) ? args : {}
        const action = text(input.action, 40) || 'list'
        try {
          if (action === 'list') return { ok: true, ...base.list(input) }
          if (action === 'stats') return { ok: true, stats: base.stats(), tags: base.tags(), sources: base.sources() }
          if (action === 'sources') return { ok: true, sources: base.sources() }
          if (action === 'get') {
            const contact = base.get(input.id)
            return contact === null ? { ok: false, error: 'контакт не найден' } : { ok: true, contact }
          }
          if (action === 'note') return { ok: true, contact: base.setNote(input.id, input.text) }
          if (action === 'tag') return { ok: true, contact: base.addTag(input.id, input.tag) }
          if (action === 'untag') return { ok: true, contact: base.removeTag(input.id, input.tag) }
          if (action === 'tagSource') return { ok: true, ...base.tagSource(input.source, input.tag) }
          if (action === 'add') return { ok: true, contact: base.addContact(input) }
          return { ok: false, error: 'неизвестное действие' }
        } catch (error) {
          return { ok: false, error: String(error?.message ?? error) }
        }
      },
    }), 'contacts: agent tool')
  })
}
