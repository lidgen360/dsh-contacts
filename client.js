window.__ModuleLoader__.load({
  id: 'dsh-contacts',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    /** Main-panel key and sidebar panellist id are the same value on purpose. */
    const PANEL_ID = 'contacts'
    /** Contact-base HTTP face registered by the Host half. */
    const API = '/api/contacts'
    /** Vendor link: campaign attribution is required by the branding rules. */
    const BRAND_URL = 'https://lidogenerator.top/?utm_source=contacts&utm_medium=app&utm_campaign=brand'
    /** «Нашли баг?»: the agent reads this chat, so reports go to the workspace, not GitHub Issues. */
    const PAGE_SIZE_CHOICES = [50, 100, 200, 500]
    const SORTS = [
      { id: 'joined', label: 'Сначала новые' },
      { id: 'name', label: 'По имени' },
      { id: 'username', label: 'По @username' },
      { id: 'status', label: 'По статусу' },
      { id: 'premium', label: 'Premium сверху' },
    ]

    const CSS = `
      .ct-wrap{--ct-accent:#4d7c00;--ct-accent-soft:color-mix(in oklab,#bdf520 22%,transparent);--ct-ava:#bdf520;--ct-ava-ink:#0a110c;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base,#0d1117);color:var(--dsw-alias-label-primary,#e8eef4);font-size:13px} @media (prefers-color-scheme: dark){.ct-wrap{--ct-accent:#bdf520}} body[data-ds-dark-theme] .ct-wrap{--ct-accent:#bdf520}
      .ct-head{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap;padding:18px 22px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,#232a33)}
      .ct-title{font-size:18px;font-weight:750;margin:0;letter-spacing:-.01em}
      .ct-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#8b98a5);margin-top:4px;font-variant-numeric:tabular-nums}
      .ct-head-actions{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .ct-btn{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:6px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#2b333d);background:transparent;color:inherit;font:inherit;font-size:12.5px;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
      .ct-btn:hover{border-color:var(--ct-accent,#bdf520);color:var(--ct-accent,#bdf520)}
      .ct-btn:disabled{opacity:.45;cursor:default}
      .ct-btn.ct-primary{background:var(--ct-ava,#bdf520);border-color:transparent;color:var(--ct-ava-ink,#0a110c);font-weight:700}
      .ct-btn.ct-primary:hover{color:var(--ct-ava-ink,#0a110c);filter:brightness(1.05)}
      .ct-btn.ct-ghost{border-color:transparent;color:var(--dsw-alias-label-secondary,#8b98a5)}
      .ct-btn.ct-ghost:hover{color:var(--ct-accent,#bdf520)}
      .ct-stats{display:grid;grid-template-columns:repeat(5,minmax(120px,1fr));gap:10px;padding:14px 22px 4px}
      .ct-stat{border:1px solid var(--dsw-alias-border-l1,#232a33);border-radius:11px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1,#141a21);display:flex;flex-direction:column;gap:2px}
      .ct-stat-n{font-size:19px;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
      .ct-stat-l{font-size:11px;letter-spacing:.03em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,#8b98a5)}
      .ct-stat.ct-live .ct-stat-n{color:var(--dsw-alias-state-success-primary,#5fd38d)}
      .ct-stat.ct-dead .ct-stat-n{color:var(--dsw-alias-state-idle-primary,#8b98a5)}
      .ct-stat.ct-brand .ct-stat-n{color:var(--ct-accent,#bdf520)}
      .ct-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:14px 22px 10px}
      .ct-search{position:relative;flex:1 1 240px;min-width:200px;max-width:420px}
      .ct-search input{width:100%;min-height:34px;padding:7px 30px 7px 32px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,#2b333d);background:transparent;color:inherit;font:inherit;font-size:13px}
      .ct-search input:focus{outline:none;border-color:var(--ct-accent,#bdf520)}
      .ct-search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--dsw-alias-label-secondary,#8b98a5);display:flex}
      .ct-search-clear{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--dsw-alias-label-secondary,#8b98a5);cursor:pointer;font-size:15px;line-height:1;padding:4px 5px;border-radius:6px}
      .ct-search-clear:hover{color:var(--ct-accent,#bdf520)}
      .ct-select{min-height:34px;padding:6px 9px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,#2b333d);background:transparent;color:inherit;font:inherit;font-size:12.5px;max-width:280px}
      .ct-select:focus{outline:none;border-color:var(--ct-accent,#bdf520)}
      .ct-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,#2b333d);border-radius:9px;overflow:hidden}
      .ct-seg button{min-height:32px;padding:5px 11px;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#8b98a5);font:inherit;font-size:12.5px;cursor:pointer;font-variant-numeric:tabular-nums}
      .ct-seg button + button{border-left:1px solid var(--dsw-alias-border-l1,#232a33)}
      .ct-seg button.ct-on{background:color-mix(in oklab,var(--ct-accent,#bdf520) 18%,transparent);color:var(--ct-accent,#bdf520);font-weight:650}
      .ct-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--dsw-alias-label-secondary,#8b98a5);cursor:pointer;user-select:none;white-space:nowrap}
      .ct-check input{accent-color:var(--ct-accent,#bdf520);width:14px;height:14px;margin:0}
      .ct-body{flex:1;min-height:0;overflow:auto;padding:4px 22px 12px}
      .ct-table{width:100%;border-collapse:collapse}
      .ct-table thead th{position:sticky;top:0;z-index:1;white-space:nowrap;text-align:left;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,#8b98a5);font-weight:600;padding:8px 10px;background:var(--dsw-alias-bg-base,#0d1117);border-bottom:1px solid var(--dsw-alias-border-l1,#232a33)}
      .ct-table tbody tr{border-bottom:1px solid color-mix(in oklab,var(--dsw-alias-border-l1,#232a33) 60%,transparent);cursor:pointer}
      .ct-table tbody tr:hover{background:color-mix(in oklab,var(--dsw-alias-bg-layer-1,#141a21) 80%,transparent)}
      .ct-table tbody tr.ct-dead{opacity:.62}
      .ct-table td{padding:9px 10px;vertical-align:middle}
      .ct-person{display:flex;align-items:center;gap:10px;min-width:0}
      .ct-ava{width:32px;height:32px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:750;letter-spacing:.02em;color:var(--ct-ava-ink,#0a110c);background:var(--ct-ava,#bdf520);box-shadow:0 0 0 2px color-mix(in oklab,var(--ct-ava,#bdf520) 28%,transparent)}
      .ct-ava.ct-ava-seo{background:#4ea1ff;box-shadow:0 0 0 2px rgba(78,161,255,.28)}
      .ct-ava.ct-ava-own{background:#ffc44e;box-shadow:0 0 0 2px rgba(255,196,78,.28)}
      .ct-ava.ct-ava-dead{background:var(--dsw-alias-bg-layer-2,#1b222b);color:var(--dsw-alias-label-secondary,#8b98a5);box-shadow:0 0 0 2px color-mix(in oklab,var(--dsw-alias-border-l2,#2b333d) 70%,transparent)}
      .ct-name{font-weight:600;font-size:13px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:280px}
      .ct-handle{font-size:11.5px;color:var(--dsw-alias-label-secondary,#8b98a5);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:280px;font-variant-numeric:tabular-nums}
      .ct-handle a{color:inherit;text-decoration:none}
      .ct-handle a:hover{color:var(--ct-accent,#bdf520);text-decoration:underline}
      .ct-chips{display:flex;gap:5px;flex-wrap:wrap}
      .ct-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:10.5px;line-height:1.5;border:1px solid color-mix(in oklab,var(--dsw-alias-border-l2,#2b333d) 80%,transparent);color:var(--dsw-alias-label-secondary,#8b98a5);white-space:nowrap;font-variant-numeric:tabular-nums}
      .ct-chip.ct-chip-ok{border-color:color-mix(in oklab,var(--dsw-alias-state-success-primary,#5fd38d) 55%,transparent);color:var(--dsw-alias-state-success-primary,#5fd38d)}
      .ct-chip.ct-chip-mute{border-style:dashed}
      .ct-chip.ct-chip-prem{border-color:#c9a24a;color:#e0b75e}
      .ct-chip.ct-chip-bot{border-color:#8a7bd8;color:#a99bf0}
      .ct-source{font-size:12px;color:var(--dsw-alias-label-secondary,#8b98a5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
      .ct-date{font-size:12px;color:var(--dsw-alias-label-secondary,#8b98a5);white-space:nowrap;font-variant-numeric:tabular-nums}
      .ct-open{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#8b98a5);cursor:pointer;padding:4px 6px;border-radius:7px;font:inherit;font-size:12px}
      .ct-open:hover{color:var(--ct-accent,#bdf520)}
      .ct-empty{padding:56px 20px;text-align:center;color:var(--dsw-alias-label-secondary,#8b98a5);font-size:13px}
      .ct-empty strong{display:block;color:var(--dsw-alias-label-primary,#e8eef4);font-size:14px;margin-bottom:4px}
      .ct-banner{margin:0 22px 8px;padding:9px 12px;border-radius:9px;font-size:12.5px;border:1px solid var(--dsw-alias-state-error-primary,#ff5c5c);color:var(--dsw-alias-state-error-primary,#ff5c5c);background:color-mix(in oklab,var(--dsw-alias-state-error-primary,#ff5c5c) 8%,transparent)}
      .ct-banner.ct-banner-info{border-color:var(--dsw-alias-border-l2,#2b333d);color:var(--dsw-alias-label-secondary,#8b98a5);background:color-mix(in oklab,var(--dsw-alias-bg-layer-1,#141a21) 70%,transparent)}
      .ct-foot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 22px;border-top:1px solid var(--dsw-alias-border-l1,#232a33);font-size:12px;color:var(--dsw-alias-label-secondary,#8b98a5);font-variant-numeric:tabular-nums}
      .ct-foot .ct-spacer{flex:1}
      .ct-pager{display:flex;align-items:center;gap:6px}
      .ct-brand{display:inline-flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary,#8b98a5);text-decoration:none;font-size:11.5px}
      .ct-brand:hover{color:var(--ct-accent,#bdf520)}
      .ct-brand-mark{width:14px;height:14px;border-radius:50%;background:var(--ct-ava,#bdf520);display:inline-block;position:relative;flex:none}
      .ct-brand-mark::after{content:"";position:absolute;inset:4px;border-radius:50%;background:#0a110c}
      .ct-badge-count{display:inline-block;padding:0 5px;border-radius:6px;background:color-mix(in oklab,var(--ct-accent,#bdf520) 16%,transparent);color:var(--ct-accent,#bdf520);font-size:10.5px;line-height:1.6}
      /* left «сколько всего» helper */
      .ct-total{font-variant-numeric:tabular-nums}
      /* drawer */
      .ct-drawer-layer{position:fixed;inset:0;z-index:60;display:flex;justify-content:flex-end;background:rgba(4,8,6,.5)}
      .ct-drawer{width:min(440px,100vw);height:100%;background:var(--dsw-alias-bg-layer-1,#10161d);border-left:1px solid var(--dsw-alias-border-l2,#2b333d);display:flex;flex-direction:column;animation:ct-slide .2s ease-out}
      @keyframes ct-slide{from{transform:translateX(18px);opacity:.4}to{transform:translateX(0);opacity:1}}
      @media (prefers-reduced-motion: reduce){.ct-drawer{animation:none}}
      .ct-drawer-head{display:flex;align-items:flex-start;gap:12px;padding:16px 16px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,#232a33)}
      .ct-drawer-title{font-size:15px;font-weight:700;margin:0;line-height:1.3;word-break:break-word}
      .ct-drawer-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#8b98a5);margin-top:3px;word-break:break-all}
      .ct-drawer-body{flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:16px}
      .ct-close{margin-left:auto;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#8b98a5);cursor:pointer;font-size:18px;line-height:1;padding:4px 6px;border-radius:7px;flex:none}
      .ct-close:hover{color:var(--ct-accent,#bdf520)}
      .ct-ava-lg{width:64px;height:64px;font-size:21px;border-radius:16px;display:grid;place-items:center;background:var(--ct-ava,#bdf520);color:var(--ct-ava-ink,#0a110c);font-weight:750}
      .ct-ava-lg.ct-ava-dead{background:var(--dsw-alias-bg-layer-2,#1b222b);color:var(--dsw-alias-label-secondary,#8b98a5)}
      .ct-ava-lg.ct-ava-seo{background:#4ea1ff;color:#04101f}
      .ct-ava-lg.ct-ava-own{background:#ffc44e;color:#221703}
      .ct-section{display:flex;flex-direction:column;gap:6px}
      .ct-section-title{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,#8b98a5);font-weight:650}
      .ct-kv{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;padding:4px 0;border-bottom:1px dashed color-mix(in oklab,var(--dsw-alias-border-l1,#232a33) 60%,transparent);font-variant-numeric:tabular-nums}
      .ct-kv span:first-child{color:var(--dsw-alias-label-secondary,#8b98a5);flex:none}
      .ct-kv span:last-child{text-align:right;word-break:break-all}
      .ct-taglist{display:flex;gap:6px;flex-wrap:wrap}
      .ct-tagbtn{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#2b333d);background:transparent;color:var(--dsw-alias-label-secondary,#8b98a5);font:inherit;font-size:11.5px;cursor:pointer}
      .ct-tagbtn:hover{border-color:var(--ct-accent,#bdf520);color:var(--ct-accent,#bdf520)}
      .ct-tagbtn.ct-on{border-color:var(--ct-accent,#bdf520);background:color-mix(in oklab,var(--ct-accent,#bdf520) 14%,transparent);color:var(--ct-accent,#bdf520);font-weight:650}
      .ct-tagbtn .ct-tagcount{opacity:.6;font-size:10.5px}
      .ct-note{width:100%;min-height:92px;resize:vertical;padding:9px 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,#2b333d);background:var(--dsw-alias-bg-base,#0d1117);color:inherit;font:inherit;font-size:12.5px;line-height:1.45}
      .ct-note:focus{outline:none;border-color:var(--ct-accent,#bdf520)}
      .ct-row-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .ct-mini{border:1px solid var(--dsw-alias-border-l2,#2b333d);background:transparent;color:inherit;border-radius:7px;font-size:11.5px;padding:4px 8px;cursor:pointer;font:inherit}
      .ct-mini:hover{border-color:var(--ct-accent,#bdf520);color:var(--ct-accent,#bdf520)}
      .ct-drawer-foot{display:flex;gap:8px;align-items:center;padding:12px 16px;border-top:1px solid var(--dsw-alias-border-l1,#232a33)}
      .ct-toast{font-size:11.5px;color:var(--dsw-alias-state-success-primary,#5fd38d)}
      .ct-loading{opacity:.6}
      @media (max-width:1100px){
        .ct-stats{grid-template-columns:repeat(3,minmax(110px,1fr))}
        .ct-table .ct-col-source,.ct-table .ct-col-date{display:none}
      }
      @media (max-width:720px){
        .ct-stats{grid-template-columns:repeat(2,minmax(110px,1fr));padding:12px 14px 2px}
        .ct-head{padding:14px 14px 10px}
        .ct-toolbar,.ct-body,.ct-foot{padding-left:14px;padding-right:14px}
        .ct-banner{margin-left:14px;margin-right:14px}
        .ct-table .ct-col-status{display:none}
        .ct-table td,.ct-table th{padding-left:7px;padding-right:7px}
        .ct-chip{white-space:normal}
        .ct-name,.ct-handle{max-width:170px}
        .ct-drawer{width:100vw}
      }
    `

    let styleInjected = false
    function injectStyle() {
      if (styleInjected || typeof document === 'undefined') return
      styleInjected = true
      const style = document.createElement('style')
      style.id = 'contacts-styles'
      style.textContent = CSS
      document.head.appendChild(style)
    }

    /* ── data helpers ─────────────────────────────────────────────────────── */

    const nf = new Intl.NumberFormat('ru-RU')

    function fmt(n) {
      return nf.format(Number(n) || 0)
    }

    function fmtDate(value) {
      if (typeof value !== 'string' || value === '') return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return '—'
      return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
    }

    function initials(contact) {
      const name = (contact.displayName || '').trim()
      if (name === '' || name === 'Удалённый аккаунт') return '#'
      const parts = name.split(/\s+/).filter(Boolean)
      if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
      return (parts[0].slice(0, 1) + parts[1].slice(0, 1)).toUpperCase()
    }

    function avatarClass(contact) {
      if (contact.status === 'deleted') return 'ct-ava ct-ava-dead'
      if (contact.tags && contact.tags.includes('our-account')) return 'ct-ava ct-ava-own'
      if (contact.tags && contact.tags.includes('seo')) return 'ct-ava ct-ava-seo'
      return 'ct-ava'
    }

    function handleText(contact) {
      if (contact.username) return '@' + contact.username
      return 'id ' + contact.tgId
    }

    function telegramLink(contact) {
      return contact.status === 'live' && contact.username ? 'https://t.me/' + contact.username : null
    }

    async function requestJson(url, init) {
      const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' }, ...init })
      const body = await response.json().catch(() => null)
      if (!response.ok || body === null || body.ok === false) {
        throw new Error((body && body.error) || 'маршрут ' + response.status)
      }
      return body
    }

    function useDebounced(value, delay) {
      const [debounced, setDebounced] = useState(value)
      useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay)
        return () => clearTimeout(timer)
      }, [value, delay])
      return debounced
    }

    function useCopy() {
      const [copied, setCopied] = useState(null)
      const timer = useRef(null)
      const copy = useCallback((text, key) => {
        const done = () => {
          setCopied(key)
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => setCopied(null), 1600)
        }
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(done)
          } else {
            done()
          }
        } catch {
          done()
        }
      }, [])
      useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
      return { copied, copy }
    }

    /* ── small ui ─────────────────────────────────────────────────────────── */

    function IconSearch() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' },
        h('circle', { cx: 11, cy: 11, r: 7 }),
        h('path', { d: 'm20 20-3.5-3.5' }),
      )
    }

    function IconRefresh() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M20 11a8 8 0 1 0-2.3 5.7' }),
        h('path', { d: 'M20 4v7h-7' }),
      )
    }

    function IconTelegram() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'currentColor' },
        h('path', { d: 'M21.9 4.3 19 19.1c-.2 1-.8 1.2-1.6.8l-4.4-3.3-2.1 2c-.2.2-.4.4-.9.4l.3-4.5 8.2-7.4c.4-.3-.1-.5-.6-.2L8.2 13.1 3.9 11.7c-.9-.3-.9-.9.2-1.3L20.6 3.5c.8-.3 1.5.2 1.3.8Z' }),
      )
    }

    function Stat(props) {
      return h('div', { className: 'ct-stat ' + (props.tone || '') },
        h('div', { className: 'ct-stat-n' }, fmt(props.value)),
        h('div', { className: 'ct-stat-l' }, props.label),
      )
    }

    function TagChip(props) {
      const tag = props.tag
      const style = tag && tag.color ? { borderColor: 'color-mix(in oklab,' + tag.color + ' 55%, transparent)', color: tag.color } : undefined
      return h('span', { className: 'ct-chip', style }, tag ? tag.title : props.slug)
    }

    /* ── drawer ───────────────────────────────────────────────────────────── */

    function Drawer(props) {
      const { contact, tags, onClose, onChanged } = props
      const [note, setNote] = useState(contact.note || '')
      const [saving, setSaving] = useState(false)
      const [busyTag, setBusyTag] = useState(null)
      const [error, setError] = useState(null)
      const { copied, copy } = useCopy()

      useEffect(() => { setNote(contact.note || '') }, [contact.id, contact.note])

      const mutate = useCallback((body) => {
        setError(null)
        return requestJson(API + '/action', {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body),
        }).then((result) => {
          if (result.contact) onChanged(result.contact)
          return result
        }).catch((reason) => {
          setError(String(reason.message || reason))
          return null
        })
      }, [onChanged])

      const saveNote = () => {
        setSaving(true)
        mutate({ action: 'note', id: contact.id, text: note }).finally(() => setSaving(false))
      }

      const toggleTag = (slug) => {
        const on = contact.tags.includes(slug)
        setBusyTag(slug)
        mutate({ action: on ? 'untag' : 'tag', id: contact.id, tag: slug }).finally(() => setBusyTag(null))
      }

      const link = telegramLink(contact)
      const dead = contact.status === 'deleted'

      return h('div', { className: 'ct-drawer-layer', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('aside', { className: 'ct-drawer', role: 'dialog', 'aria-label': 'Контакт' },
          h('div', { className: 'ct-drawer-head' },
            h('div', { style: { display: 'flex', gap: 12, alignItems: 'flex-start', minWidth: 0 } },
              h('div', { className: 'ct-ava-lg ' + avatarClass(contact) }, initials(contact)),
              h('div', { style: { minWidth: 0 } },
                h('h2', { className: 'ct-drawer-title' }, contact.displayName),
                h('div', { className: 'ct-drawer-sub' },
                  contact.username ? '@' + contact.username : 'нет @username',
                  ' · ' + (dead ? 'аккаунт удалён' : 'аккаунт активен'),
                ),
              ),
            ),
            h('button', { className: 'ct-close', 'aria-label': 'Закрыть', onClick: onClose }, '×'),
          ),
          h('div', { className: 'ct-drawer-body' },
            error ? h('div', { className: 'ct-banner', style: { margin: 0 } }, error) : null,
            dead ? h('div', { className: 'ct-banner ct-banner-info', style: { margin: 0 } },
              'Аккаунт удалён или скрыт в Telegram: остались только id и дата вступления в чат. Написать нельзя.') : null,
            h('div', { className: 'ct-row-actions' },
              link ? h('a', { className: 'ct-btn', href: link, target: '_blank', rel: 'noreferrer noopener' },
                h(IconTelegram), 'Написать в Telegram') : null,
              h('button', { className: 'ct-mini', onClick: () => copy('@' + contact.username, 'handle') }, contact.username ? (copied === 'handle' ? 'Скопировано' : 'Скопировать @username') : 'нет @username'),
              h('button', { className: 'ct-mini', onClick: () => copy(contact.tgId, 'id') }, copied === 'id' ? 'Скопировано' : 'Скопировать id'),
            ),
            h('div', { className: 'ct-section' },
              h('div', { className: 'ct-section-title' }, 'Метки'),
              h('div', { className: 'ct-taglist' },
                tags.map((tag) => h('button', {
                  key: tag.slug,
                  className: 'ct-tagbtn ' + (contact.tags.includes(tag.slug) ? 'ct-on' : ''),
                  disabled: busyTag !== null,
                  onClick: () => toggleTag(tag.slug),
                },
                  tag.title,
                  h('span', { className: 'ct-tagcount' }, fmt(tag.count)),
                )),
              ),
            ),
            h('div', { className: 'ct-section' },
              h('div', { className: 'ct-section-title' }, 'Карточка'),
              h('div', { className: 'ct-kv' }, h('span', {}, 'Telegram id'), h('span', {}, contact.tgId)),
              contact.username ? h('div', { className: 'ct-kv' }, h('span', {}, '@username'), h('span', {}, '@' + contact.username)) : null,
              h('div', { className: 'ct-kv' }, h('span', {}, 'Статус'), h('span', {}, dead ? 'удалён' : 'активен')),
              contact.premium ? h('div', { className: 'ct-kv' }, h('span', {}, 'Premium'), h('span', {}, 'да')) : null,
              contact.verified ? h('div', { className: 'ct-kv' }, h('span', {}, 'Подтверждён'), h('span', {}, 'да')) : null,
              contact.bot ? h('div', { className: 'ct-kv' }, h('span', {}, 'Бот'), h('span', {}, 'да')) : null,
              h('div', { className: 'ct-kv' }, h('span', {}, 'Источник'), h('span', {}, contact.sourceTitle || '—')),
              h('div', { className: 'ct-kv' }, h('span', {}, 'В группе с'), h('span', {}, fmtDate(contact.joinDate))),
            ),
            h('div', { className: 'ct-section' },
              h('div', { className: 'ct-section-title' }, 'Заметка'),
              h('textarea', {
                className: 'ct-note',
                value: note,
                placeholder: 'Что важно знать об этом человеке: чем занимается, откуда знакомы, о чём говорили…',
                onChange: (event) => setNote(event.target.value),
              }),
            ),
          ),
          h('div', { className: 'ct-drawer-foot' },
            h('button', { className: 'ct-btn ct-primary', disabled: saving || note === (contact.note || ''), onClick: saveNote },
              saving ? 'Сохраняем…' : 'Сохранить заметку'),
            h('button', { className: 'ct-btn ct-ghost', onClick: onClose }, 'Закрыть'),
          ),
        ),
      )
    }

    /* ── page ─────────────────────────────────────────────────────────────── */

    function ContactsPage() {
      const [meta, setMeta] = useState(null)
      const [metaError, setMetaError] = useState(null)
      const [data, setData] = useState({ items: [], total: 0 })
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [search, setSearch] = useState('')
      const [tag, setTag] = useState('')
      const [source, setSource] = useState('')
      const [status, setStatus] = useState('')
      const [hasUsername, setHasUsername] = useState(false)
      const [sort, setSort] = useState('joined')
      const [limit, setLimit] = useState(100)
      const [offset, setOffset] = useState(0)
      const [selected, setSelected] = useState(null)
      const [refreshKey, setRefreshKey] = useState(0)
      const q = useDebounced(search, 260)

      useEffect(() => { setOffset(0) }, [q, tag, source, status, hasUsername, sort, limit])

      useEffect(() => {
        let cancelled = false
        requestJson(API + '/meta')
          .then((result) => {
            if (cancelled) return
            setMeta({ stats: result.stats, tags: result.tags, sources: result.sources })
            setMetaError(null)
          })
          .catch((reason) => { if (!cancelled) setMetaError(String(reason.message || reason)) })
        return () => { cancelled = true }
      }, [refreshKey])

      useEffect(() => {
        let cancelled = false
        const controller = new AbortController()
        const params = new URLSearchParams()
        if (q.trim() !== '') params.set('q', q.trim())
        if (tag !== '') params.set('tag', tag)
        if (source !== '') params.set('source', source)
        if (status !== '') params.set('status', status)
        if (hasUsername) params.set('hasUsername', '1')
        params.set('sort', sort)
        params.set('limit', String(limit))
        params.set('offset', String(offset))
        setLoading(true)
        requestJson(API + '/list?' + params.toString(), { signal: controller.signal })
          .then((result) => {
            if (cancelled) return
            setData({ items: result.items, total: result.total })
            setError(null)
          })
          .catch((reason) => {
            if (cancelled || reason.name === 'AbortError') return
            setError(String(reason.message || reason))
            setData({ items: [], total: 0 })
          })
          .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true; controller.abort() }
      }, [q, tag, source, status, hasUsername, sort, limit, offset, refreshKey])

      const tags = useMemo(() => (meta && meta.tags) || [], [meta])
      const sources = useMemo(() => (meta && meta.sources) || [], [meta])
      const stats = meta && meta.stats ? meta.stats : null
      const tagBySlug = useMemo(() => {
        const map = {}
        for (const item of tags) map[item.slug] = item
        return map
      }, [tags])
      const marketologCount = tagBySlug.marketolog ? tagBySlug.marketolog.count : 0

      const refresh = useCallback(() => {
        setRefreshKey((key) => key + 1)
      }, [])

      const onChanged = useCallback((contact) => {
        setSelected(contact)
        setData((current) => ({
          ...current,
          items: current.items.map((item) => (item.id === contact.id ? contact : item)),
        }))
        setRefreshKey((key) => key + 1)
      }, [])

      const pageEnd = Math.min(offset + data.items.length, data.total)
      const canPrev = offset > 0
      const canNext = offset + limit < data.total

      const statusCounts = stats
        ? [{ id: '', label: 'Все', count: stats.contacts }, { id: 'live', label: 'Живые', count: stats.live }, { id: 'deleted', label: 'Удалённые', count: stats.deleted }]
        : [{ id: '', label: 'Все', count: 0 }, { id: 'live', label: 'Живые', count: 0 }, { id: 'deleted', label: 'Удалённые', count: 0 }]

      return h('div', { className: 'ct-wrap' },
        h('div', { className: 'ct-head' },
          h('div', {},
            h('h1', { className: 'ct-title' }, 'База контактов'),
            h('div', { className: 'ct-sub' },
              stats
                ? fmt(stats.contacts) + ' человек · ' + fmt(marketologCount) + ' с меткой «Маркетолог» · '
                  + fmt(sources.length) + ' ' + (sources.length === 1 ? 'чат' : 'чатов')
                : 'Загружаем базу…',
            ),
          ),
          h('div', { className: 'ct-head-actions' },
            h('button', { className: 'ct-btn', onClick: refresh, title: 'Перечитать базу' }, h(IconRefresh), 'Обновить'),
          ),
        ),
        h('div', { className: 'ct-stats' },
          h(Stat, { label: 'Всего', value: stats ? stats.contacts : 0 }),
          h(Stat, { label: 'Живые', value: stats ? stats.live : 0, tone: 'ct-live' }),
          h(Stat, { label: 'Удалённые', value: stats ? stats.deleted : 0, tone: 'ct-dead' }),
          h(Stat, { label: 'С @username', value: stats ? stats.withUsername : 0 }),
          h(Stat, { label: 'Маркетологи', value: marketologCount, tone: 'ct-brand' }),
        ),
        metaError ? h('div', { className: 'ct-banner' }, 'База недоступна: ' + metaError + '. Проверь, что файл ops/contacts/base.db на месте и харнесс перезапущен с плагином.') : null,
        error ? h('div', { className: 'ct-banner' }, 'Не удалось прочитать список: ' + error) : null,
        h('div', { className: 'ct-toolbar' },
          h('div', { className: 'ct-search' },
            h('span', { className: 'ct-search-icon' }, h(IconSearch)),
            h('input', {
              type: 'search',
              value: search,
              placeholder: 'Имя, @username или Telegram id',
              onChange: (event) => setSearch(event.target.value),
            }),
            search !== '' ? h('button', { className: 'ct-search-clear', onClick: () => setSearch(''), 'aria-label': 'Очистить' }, '×') : null,
          ),
          h('select', { className: 'ct-select', value: tag, onChange: (event) => setTag(event.target.value), title: 'Метка' },
            h('option', { value: '' }, 'Все метки'),
            tags.map((item) => h('option', { key: item.slug, value: item.slug }, item.title + ' (' + fmt(item.count) + ')')),
          ),
          h('select', { className: 'ct-select', value: source, onChange: (event) => setSource(event.target.value), title: 'Источник' },
            h('option', { value: '' }, 'Все чаты'),
            sources.map((item) => h('option', { key: item.id, value: item.id }, item.title + ' (' + fmt(item.count) + ')')),
          ),
          h('div', { className: 'ct-seg', role: 'group', 'aria-label': 'Статус аккаунта' },
            statusCounts.map((item) => h('button', {
              key: item.id || 'all',
              className: status === item.id ? 'ct-on' : '',
              onClick: () => setStatus(item.id),
            }, item.label + ' ' + fmt(item.count))),
          ),
          h('label', { className: 'ct-check' },
            h('input', { type: 'checkbox', checked: hasUsername, onChange: (event) => setHasUsername(event.target.checked) }),
            'только с @username',
          ),
          h('select', { className: 'ct-select', value: sort, onChange: (event) => setSort(event.target.value), title: 'Сортировка' },
            SORTS.map((item) => h('option', { key: item.id, value: item.id }, item.label)),
          ),
        ),
        h('div', { className: 'ct-body' },
          data.items.length === 0 && !loading
            ? h('div', { className: 'ct-empty' },
              h('strong', {}, 'Ничего не найдено'),
              search || tag || source || status || hasUsername ? 'Сбрось фильтры или измени запрос.' : 'В базе пока нет контактов: импортируй архив участников.')
            : h('table', { className: 'ct-table' },
              h('thead', {},
                h('tr', {},
                  h('th', {}, 'Контакт'),
                  h('th', { className: 'ct-col-status' }, 'Статус'),
                  h('th', {}, 'Метки'),
                  h('th', { className: 'ct-col-source' }, 'Источник'),
                  h('th', { className: 'ct-col-date' }, 'В группе с'),
                  h('th', {}, ''),
                ),
              ),
              h('tbody', {},
                data.items.map((contact) => {
                  const link = telegramLink(contact)
                  return h('tr', {
                    key: contact.id,
                    className: (contact.status === 'deleted' ? 'ct-dead' : '') + (loading ? ' ct-loading' : ''),
                    onClick: () => setSelected(contact),
                  },
                    h('td', {},
                      h('div', { className: 'ct-person' },
                        h('div', { className: avatarClass(contact) }, initials(contact)),
                        h('div', { style: { minWidth: 0 } },
                          h('div', { className: 'ct-name' }, contact.displayName),
                          h('div', { className: 'ct-handle' },
                            contact.username
                              ? (link
                                ? h('a', { href: link, target: '_blank', rel: 'noreferrer noopener', onClick: (event) => event.stopPropagation() }, '@' + contact.username)
                                : '@' + contact.username)
                              : 'id ' + contact.tgId,
                          ),
                        ),
                      ),
                    ),
                    h('td', { className: 'ct-col-status' },
                      h('div', { className: 'ct-chips' },
                        contact.status === 'deleted'
                          ? h('span', { className: 'ct-chip ct-chip-mute' }, 'удалён')
                          : h('span', { className: 'ct-chip ct-chip-ok' }, 'активен'),
                        contact.premium ? h('span', { className: 'ct-chip ct-chip-prem' }, 'premium') : null,
                        contact.bot ? h('span', { className: 'ct-chip ct-chip-bot' }, 'бот') : null,
                      ),
                    ),
                    h('td', {},
                      h('div', { className: 'ct-chips' },
                        contact.tags.map((slug) => h(TagChip, { key: slug, slug, tag: tagBySlug[slug] })),
                        contact.note ? h('span', { className: 'ct-chip', title: contact.note }, 'заметка') : null,
                      ),
                    ),
                    h('td', { className: 'ct-col-source' }, h('div', { className: 'ct-source' }, contact.sourceTitle || '—')),
                    h('td', { className: 'ct-col-date' }, h('span', { className: 'ct-date' }, fmtDate(contact.joinDate))),
                    h('td', { style: { textAlign: 'right' } },
                      h('button', {
                        className: 'ct-open',
                        title: 'Открыть карточку',
                        onClick: (event) => { event.stopPropagation(); setSelected(contact) },
                      }, 'Открыть'),
                    ),
                  )
                }),
              ),
            ),
        ),
        h('div', { className: 'ct-foot' },
          h('span', { className: 'ct-total' },
            data.total === 0 ? 'пусто' : fmt(offset + 1) + '–' + fmt(pageEnd) + ' из ' + fmt(data.total)),
          loading ? h('span', {}, 'обновляем…') : null,
          h('span', { className: 'ct-spacer' }),
          h('div', { className: 'ct-check' },
            'на странице',
            h('select', {
              className: 'ct-select',
              style: { minHeight: 28, padding: '3px 6px' },
              value: limit,
              onChange: (event) => setLimit(Number(event.target.value)),
            }, PAGE_SIZE_CHOICES.map((size) => h('option', { key: size, value: size }, String(size)))),
          ),
          h('div', { className: 'ct-pager' },
            h('button', { className: 'ct-btn', disabled: !canPrev || loading, onClick: () => setOffset(Math.max(0, offset - limit)) }, '← Назад'),
            h('button', { className: 'ct-btn', disabled: !canNext || loading, onClick: () => setOffset(offset + limit) }, 'Вперёд →'),
          ),
          h('a', { className: 'ct-brand', href: BRAND_URL, target: '_blank', rel: 'noreferrer noopener', title: 'Lidogen 360' },
            h('span', { className: 'ct-brand-mark', 'aria-hidden': 'true' }),
            'lidogenerator.top',
          ),
        ),
        selected ? h(Drawer, {
          contact: selected,
          tags,
          onClose: () => setSelected(null),
          onChanged,
        }) : null,
      )
    }

    /* ── error boundary ───────────────────────────────────────────────────── */

    class PageBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        try { console.warn('[contacts]', error) } catch { /* console may be unavailable */ }
      }
      render() {
        if (this.state.error) return null
        return this.props.children
      }
    }

    function withBoundary(Component) {
      return function SafePage(props) {
        return h(PageBoundary, null, h(Component, props))
      }
    }

    /* ── sidebar icon ─────────────────────────────────────────────────────── */

    function ContactsIcon() {
      return h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('rect', { x: 4, y: 3, width: 16, height: 18, rx: 2.4 }),
        h('circle', { cx: 10.5, cy: 9.5, r: 2.2 }),
        h('path', { d: 'M7.2 16.2c.4-1.7 1.7-2.7 3.3-2.7s2.9 1 3.3 2.7' }),
        h('path', { d: 'M16 8h1.6M16 12h1.6M16 16h1.6' }),
      )
    }

    /* ── plugin entry ─────────────────────────────────────────────────────── */

    function apply(ctx) {
      injectStyle()
      const label = () => 'База контактов'
      // A global central panel: the sidebar owns its icon, the main slot its page.
      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        inject: () => ({ ctx }),
      }, withBoundary(ContactsPage))), 'contacts: contact base panel')
      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 22,
        label,
      }, withBoundary(ContactsIcon))), 'contacts: sidebar icon')
    }

    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
