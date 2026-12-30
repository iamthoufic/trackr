import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

/** A text box with suggestions. Anything typed is a valid answer. */
export function Combobox({ id, value, options, placeholder, maxLength, onType, onPick, onBlur }: {
  id: string; value: string; options: string[]; placeholder: string; maxLength?: number
  onType: (v: string) => void; onPick: (v: string) => void; onBlur: () => void
}) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState(false) // show everything until the person types
  const [at, setAt] = useState(-1)
  const box = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const q = value.trim().toLowerCase()
  const hits = filter && q ? options.filter((o) => o.toLowerCase().includes(q)) : options
  const custom = filter && q && !options.some((o) => o.toLowerCase() === q) ? value.trim() : ''
  const rows = custom ? [...hits, custom] : hits

  // Drawn above the pop-up so its scrolling area can't cut the list off.
  useEffect(() => {
    const el = list.current
    if (!open || !el || !box.current) return
    el.showPopover?.() // browsers without it still show the list, just inside the form
    const place = () => {
      const r = box.current!.getBoundingClientRect()
      const below = innerHeight - r.bottom - 12
      const up = below < 200 && r.top > below
      el.style.left = `${r.left}px`
      el.style.width = `${r.width}px`
      el.style.maxHeight = `${Math.min(280, (up ? r.top : below + 6) - 12)}px`
      el.style.top = up ? 'auto' : `${r.bottom + 4}px`
      el.style.bottom = up ? `${innerHeight - r.top + 4}px` : 'auto'
    }
    place()
    addEventListener('scroll', place, true)
    addEventListener('resize', place)
    return () => { removeEventListener('scroll', place, true); removeEventListener('resize', place) }
  }, [open])
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [at])

  const show = () => { setOpen(true); setFilter(false); setAt(-1) }
  const hide = () => { setOpen(false); setAt(-1) }
  const pick = (v: string) => { onPick(v); hide() }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show()
      const n = rows.length
      if (n) setAt(e.key === 'ArrowDown' ? (at + 1) % n : (at <= 0 ? n : at) - 1)
    } else if (e.key === 'Enter' && open) {
      e.preventDefault()
      if (rows[at]) pick(rows[at])
      else hide()
    } else if (e.key === 'Escape' && open) {
      e.preventDefault() // close the list, not the whole form
      e.stopPropagation()
      hide()
    }
  }
  return (
    <div className="combo">
      <input ref={box} id={id} type="text" role="combobox" autoComplete="off" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined} placeholder={placeholder} maxLength={maxLength} value={value}
        onChange={(e) => { onType(e.target.value); setOpen(true); setFilter(true); setAt(-1) }}
        onClick={() => { if (!open) show() }} onKeyDown={key} onBlur={() => { hide(); onBlur() }} />
      <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      {open && rows.length > 0 && (
        <ul ref={list} id={`${id}-list`} role="listbox" popover="manual" className="options" aria-label="Suggestions" onPointerDown={(e) => e.preventDefault()}>
          {rows.map((o, i) => (
            <li key={o} id={`${id}-${i}`} role="option" aria-selected={o.toLowerCase() === q} data-at={i === at || undefined} onClick={() => pick(o)}>
              {custom && i === rows.length - 1 ? <>Use “{o}”</> : o}
            </li>))}
        </ul>)}
    </div>
  )
}
