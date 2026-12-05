import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './icons'

// ── Btn ──────────────────────────────────────────────────────────────────────
interface BtnProps {
  kind?: 'ghost' | 'primary' | 'danger' | ''
  size?: 'sm' | ''
  icon?: string
  children?: ReactNode
  onClick?: () => void
  disabled?: boolean
  title?: string
  className?: string
}

export function Btn({ kind = '', size = '', icon, children, onClick, disabled, title, className }: BtnProps) {
  const cls = ['btn', kind, size, className].filter(Boolean).join(' ')
  return (
    <button className={cls} onClick={onClick} disabled={disabled} title={title}>
      {icon && <Icon name={icon} />}{children}
    </button>
  )
}

// ── Pill ─────────────────────────────────────────────────────────────────────
interface PillProps { tone?: string; children: ReactNode; mono?: boolean }

export function Pill({ tone, children, mono }: PillProps) {
  return (
    <span className={['pill', tone ?? '', mono ? 'mono' : ''].filter(Boolean).join(' ')}>
      {children}
    </span>
  )
}

// ── Switch ───────────────────────────────────────────────────────────────────
interface SwitchProps { checked: boolean; onChange: (v: boolean) => void }

export function Switch({ checked, onChange }: SwitchProps) {
  return (
    <label className="switch" onClick={e => e.stopPropagation()}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="track" /><span className="knob" />
    </label>
  )
}

// ── Check ────────────────────────────────────────────────────────────────────
interface CheckProps { on: boolean; onClick: () => void; children: ReactNode }

export function Check({ on, onClick, children }: CheckProps) {
  return (
    <button className={`check${on ? ' on' : ''}`} onClick={onClick} type="button">
      <span className="box"><Icon name="check" /></span>
      <span>{children}</span>
    </button>
  )
}

// ── Field ────────────────────────────────────────────────────────────────────
interface FieldProps { label?: string; hint?: string; children: ReactNode }

export function Field({ label, hint, children }: FieldProps) {
  return (
    <div className="field">
      {label && <label className="field-label">{label}</label>}
      {children}
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  )
}

// ── Segmented ────────────────────────────────────────────────────────────────
interface SegOption { value: string; label: string; icon?: string; desc?: string }

interface SegmentedProps {
  value: string
  options: SegOption[]
  onChange: (v: string) => void
  toneFor?: (v: string) => string
}

export function Segmented({ value, options, onChange, toneFor }: SegmentedProps) {
  return (
    <div className="seg">
      {options.map(o => (
        <button
          key={o.value}
          className={[value === o.value ? 'on' : '', value === o.value && toneFor ? toneFor(o.value) : ''].filter(Boolean).join(' ')}
          onClick={() => onChange(o.value)}
          title={o.desc}
        >
          {o.icon && <Icon name={o.icon} />}{o.label}
        </button>
      ))}
    </div>
  )
}

// ── Modal ────────────────────────────────────────────────────────────────────
interface ModalProps {
  title: string
  sub?: string
  icon?: string
  onClose: () => void
  children: ReactNode
  foot?: ReactNode
  wide?: boolean
}

export function Modal({ title, sub, icon, onClose, children, foot, wide }: ModalProps) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal${wide ? ' wide' : ''}`} onMouseDown={e => e.stopPropagation()}>
        <div className="modal-head">
          {icon && (
            <div className="hh-icn" style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--y-soft)', color: 'var(--y)', display: 'grid', placeItems: 'center' }}>
              <Icon name={icon} />
            </div>
          )}
          <div>
            <div className="mh-title">{title}</div>
            {sub && <div className="mh-sub">{sub}</div>}
          </div>
          <button className="x-btn" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  )
}

// ── useRevealEntity ─────────────────────────────────────────────────────────
// Scrolls the selected entity card (marked with data-entity-id) into view.
// When focusId matches, also focuses and selects the card's [data-autofocus]
// field, e.g. the name input of a freshly created group or rule.
export function useRevealEntity(selectedId: string | null, focusId: { current: string | null }) {
  useEffect(() => {
    if (!selectedId) return
    const card = document.querySelector<HTMLElement>(`[data-entity-id="${CSS.escape(selectedId)}"]`)
    if (!card) return
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    if (focusId.current === selectedId) {
      focusId.current = null
      const input = card.querySelector<HTMLInputElement>('[data-autofocus]')
      input?.focus({ preventScroll: true })
      input?.select()
    }
  }, [selectedId, focusId])
}
