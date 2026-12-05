import { useRef, useState } from 'react'
import type { Policy, Rule, Entry, DeviceGroup } from '../lib/types'
import { ENTRY_CATEGORIES, ENFORCEMENTS, accessLabel, shortId, ruleSummary, CAT_ICON } from '../lib/constants'
import { Icon } from './icons'
import { Btn, Check, Field, Segmented, useRevealEntity } from './primitives'
import { EmptyHint } from './GroupsView'

// ── helpers ───────────────────────────────────────────────────────────────────
function enfColor(t: string) {
  if (t === 'allow' || t === 'auditAllow') return 'var(--allow)'
  if (t === 'deny'  || t === 'auditDeny')  return 'var(--deny)'
  return 'var(--audit)'
}

function enfTone(t: string) {
  if (t === 'allow' || t === 'auditAllow') return 'allow'
  if (t === 'deny'  || t === 'auditDeny')  return 'deny'
  return 'audit'
}

function summarizeEnforcement(rule: Rule): string[] {
  return [...new Set((rule.entries ?? []).map(e => e.enforcement?.$type ?? 'deny'))]
}

// ── GroupRefPicker ─────────────────────────────────────────────────────────────
interface GroupRefPickerProps {
  label: string
  ids: string[]
  groups: DeviceGroup[]
  onChange: (ids: string[]) => void
  exclude?: string[]
}

function GroupRefPicker({ label, ids, groups, onChange, exclude = [] }: GroupRefPickerProps) {
  const [open, setOpen] = useState(false)
  const avail = groups.filter(g => !ids.includes(g.id) && !exclude.includes(g.id))

  return (
    <div className="field">
      <label className="field-label">{label}</label>
      <div className="tag-row">
        {ids.map(id => {
          const g = groups.find(x => x.id === id)
          return (
            <span key={id} className="chip">
              <Icon name="group" style={{ width: 13, height: 13, color: 'var(--ink-mid)' }} />
              {g ? g.name : <span style={{ color: 'var(--deny)' }}>{shortId(id)} (missing)</span>}
              <span className="x" onClick={() => onChange(ids.filter(x => x !== id))}>×</span>
            </span>
          )
        })}
        <span className="chip add" onClick={() => setOpen(!open)}>
          <Icon name="plus" style={{ width: 13, height: 13 }} />add group
        </span>
      </div>
      {open && (
        <div className="card" style={{ marginTop: 8, padding: 6, maxHeight: 200, overflow: 'auto' }}>
          {avail.length === 0
            ? <div className="muted" style={{ padding: 8, fontSize: 12.5 }}>No more groups available.</div>
            : avail.map(g => (
                <div key={g.id} className="tree-node"
                  onClick={() => { onChange([...ids, g.id]); setOpen(false) }}>
                  <span className="dot" style={{ background: 'var(--y)' }} />
                  <span className="t-name">{g.name}</span>
                  <span className="t-meta">{shortId(g.id)}</span>
                </div>
              ))
          }
        </div>
      )}
    </div>
  )
}

// ── EntryEditor ────────────────────────────────────────────────────────────────
interface EntryEditorProps {
  entry: Entry
  onChange: (patch: Partial<Entry>) => void
  onDelete: () => void
  canDelete: boolean
}

function EntryEditor({ entry, onChange, onDelete, canDelete }: EntryEditorProps) {
  const cat     = ENTRY_CATEGORIES.find(c => c.type === entry.$type) ?? ENTRY_CATEGORIES[0]
  const enf     = entry.enforcement ?? { $type: 'deny' as const }
  const enfMeta = ENFORCEMENTS.find(x => x.type === enf.$type) ?? ENFORCEMENTS[0]
  const access  = entry.access ?? []

  const setCat = (type: string) => {
    const c = ENTRY_CATEGORIES.find(x => x.type === type) ?? ENTRY_CATEGORIES[0]
    onChange({ $type: type as Entry['$type'], access: access.filter(a => (c.access as string[]).includes(a)) as Entry['access'] })
  }

  const setEnf = (type: string) => {
    const m = ENFORCEMENTS.find(x => x.type === type) ?? ENFORCEMENTS[0]
    const next = { $type: type as Entry['enforcement']['$type'] } as Entry['enforcement']
    if (m.optionsRequired) (next as Record<string, unknown>)['options'] = [m.optionsEnum[0]]
    onChange({ enforcement: next })
  }

  const toggleAccess = (a: string) =>
    onChange({ access: (access.includes(a as never) ? access.filter(x => x !== a) : [...access, a]) as Entry['access'] })

  const toggleOpt = (o: string) => {
    const cur = (enf as Record<string, unknown>)['options'] as string[] | undefined ?? []
    onChange({ enforcement: { ...enf, options: cur.includes(o) ? cur.filter(x => x !== o) : [...cur, o] } as Entry['enforcement'] })
  }

  const opts = (enf as Record<string, unknown>)['options'] as string[] | undefined ?? []

  return (
    <div className="card" style={{ background: 'var(--bg-1)', padding: 13, marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div className="entity-glyph" style={{ width: 26, height: 26, background: 'var(--bg-3)' }}>
          <Icon name={CAT_ICON[cat.type] ?? 'cube'} style={{ width: 14, height: 14 }} />
        </div>
        <select className="select" style={{ width: 180, height: 32 }} value={entry.$type}
          onChange={e => setCat(e.target.value)}>
          {ENTRY_CATEGORIES.map(c => <option key={c.type} value={c.type}>{c.label}</option>)}
        </select>
        <span className="muted" style={{ fontSize: 12 }}>{cat.short}</span>
        <div style={{ flex: 1 }} />
        {canDelete && (
          <button className="qb-x" onClick={onDelete} title="Remove entry">
            <Icon name="trash" style={{ width: 14, height: 14 }} />
          </button>
        )}
      </div>

      <div className="field" style={{ marginBottom: 12 }}>
        <label className="field-label">Enforcement</label>
        <Segmented
          value={enf.$type}
          options={ENFORCEMENTS.map(x => ({ value: x.type, label: x.label }))}
          toneFor={enfTone}
          onChange={setEnf}
        />
      </div>

      {enfMeta.optionsEnum.length > 0 && (
        <div className="field" style={{ marginBottom: 12 }}>
          <label className="field-label">
            Options {enfMeta.optionsRequired && <span style={{ color: 'var(--warn)' }}>· at least one required</span>}
          </label>
          <div className="tag-row">
            {enfMeta.optionsEnum.map(o => {
              const on = opts.includes(o)
              return (
                <span key={o}
                  className={`chip${on ? '' : ' add'}`}
                  style={on ? { borderColor: 'var(--y-line)', background: 'var(--y-soft)', color: 'var(--ink-hi)' } : undefined}
                  onClick={() => toggleOpt(o)}>
                  {on && <Icon name="check" style={{ width: 12, height: 12, color: 'var(--y)' }} />}
                  {o.replace(/_/g, ' ')}
                </span>
              )
            })}
          </div>
        </div>
      )}

      <div className="field" style={{ marginBottom: 0 }}>
        <label className="field-label">Applies to access types</label>
        <div className="check-grid">
          {(cat.access as string[]).map(a => (
            <Check key={a} on={access.includes(a as never)} onClick={() => toggleAccess(a)}>
              {accessLabel(a)}
            </Check>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── RuleBody ──────────────────────────────────────────────────────────────────
interface RuleBodyProps {
  rule: Rule
  groups: DeviceGroup[]
  policy: Policy
  onUpdate: (patch: Partial<Rule>) => void
  onDelete: () => void
}

function RuleBody({ rule, groups, policy: _policy, onUpdate, onDelete }: RuleBodyProps) {
  const entries = rule.entries ?? []

  const updEntry = (i: number, patch: Partial<Entry>) =>
    onUpdate({ entries: entries.map((e, j) => j === i ? { ...e, ...patch } : e) })

  const addEntry = () =>
    onUpdate({ entries: [...entries, { $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }] })

  const delEntry = (i: number) =>
    onUpdate({ entries: entries.filter((_, j) => j !== i) })

  return (
    <div className="entity-body">
      <div style={{ margin: '14px 0' }}>
        <Field label="Rule name">
          <input className="input" data-autofocus value={rule.name || ''} onChange={e => onUpdate({ name: e.target.value })} />
        </Field>
      </div>

      <div className="summary-line">
        <Icon name="info" style={{ width: 13, height: 13, verticalAlign: -2, marginRight: 6, color: 'var(--y)' }} />
        {ruleSummary(rule, groups)}.
      </div>

      <div className="subhead"><Icon name="filter" style={{ width: 13, height: 13 }} />Targeting</div>
      <GroupRefPicker label="Include groups" ids={rule.includeGroups ?? []} groups={groups}
        exclude={rule.excludeGroups} onChange={v => onUpdate({ includeGroups: v })} />
      <GroupRefPicker label="Exclude groups (exceptions)" ids={rule.excludeGroups ?? []} groups={groups}
        exclude={rule.includeGroups} onChange={v => onUpdate({ excludeGroups: v })} />

      <div className="subhead"><Icon name="bolt" style={{ width: 13, height: 13 }} />Enforcement entries</div>
      {entries.map((e, i) => (
        <EntryEditor key={i} entry={e} onChange={p => updEntry(i, p)}
          onDelete={() => delEntry(i)} canDelete={entries.length > 1} />
      ))}
      <button className="qb-addbtn" style={{ marginTop: 4 }} onClick={addEntry}>
        <Icon name="plus" style={{ width: 12, height: 12 }} />add entry
      </button>

      <div style={{ display: 'flex', marginTop: 18 }}>
        <div style={{ flex: 1 }} />
        <Btn kind="ghost" size="sm" className="danger" icon="trash" onClick={onDelete}>Delete rule</Btn>
      </div>
    </div>
  )
}

// ── RulesView ─────────────────────────────────────────────────────────────────
interface RulesViewProps {
  policy: Policy
  setPolicy: (p: Policy) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  flagsFor: (scope: string, refId: string) => { error: number; warning: number }
}

export function RulesView({ policy, setPolicy, selectedId, onSelect, flagsFor }: RulesViewProps) {
  const rules  = policy.rules  ?? []
  const groups = policy.groups ?? []
  const focusId = useRef<string | null>(null)
  useRevealEntity(selectedId, focusId)

  const addRule = () => {
    const r: Rule = {
      id: crypto.randomUUID(), name: 'New Rule', includeGroups: [], excludeGroups: [],
      entries: [{ $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }],
    }
    setPolicy({ ...policy, rules: [...rules, r] })
    focusId.current = r.id
    onSelect(r.id)
  }

  const update = (id: string, patch: Partial<Rule>) =>
    setPolicy({ ...policy, rules: rules.map(r => r.id === id ? { ...r, ...patch } : r) })

  const remove = (id: string) => {
    setPolicy({ ...policy, rules: rules.filter(r => r.id !== id) })
    onSelect(null)
  }

  const move = (idx: number, dir: number) => {
    const j = idx + dir
    if (j < 0 || j >= rules.length) return
    const next = rules.slice()
    ;[next[idx], next[j]] = [next[j], next[idx]]
    setPolicy({ ...policy, rules: next })
  }

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Enforcement Rules</div>
          <div className="ch-sub">Evaluated top-to-bottom · first matching entry wins · ordering matters</div>
        </div>
        <div className="ch-actions"><Btn kind="primary" icon="plus" onClick={addRule}>New rule</Btn></div>
      </div>
      <div className="pad">
        {rules.length === 0 && (
          <EmptyHint icon="rules" title="No rules yet"
            body="A rule binds device groups to enforcement actions (allow / deny / audit) per access type."
            action={<Btn kind="primary" icon="plus" onClick={addRule}>New rule</Btn>} />
        )}
        {rules.map((r, idx) => {
          const flags = flagsFor('rules', r.id)
          const sel   = selectedId === r.id
          const enfTypes = summarizeEnforcement(r)
          return (
            <div key={r.id} data-entity-id={r.id} className={`card entity${sel ? ' sel' : ''}`}>
              <div className="entity-head" onClick={() => onSelect(sel ? null : r.id)}>
                <div className="entity-glyph" style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', top: -7, left: -7, width: 18, height: 18, borderRadius: 5, background: 'var(--bg-4)', color: 'var(--ink-mid)', fontSize: 10, fontFamily: 'var(--mono)', display: 'grid', placeItems: 'center', border: '1px solid var(--line)' }}>{idx + 1}</span>
                  <Icon name="rules" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="entity-title">{r.name || <span className="muted">Untitled rule</span>}</div>
                  <div className="entity-meta">
                    <span>{(r.entries ?? []).length} entr{(r.entries ?? []).length === 1 ? 'y' : 'ies'}</span>
                    <span>·</span>
                    <span style={{ display: 'inline-flex', gap: 4 }}>
                      {enfTypes.map((t, i) => (
                        <span key={i} style={{ width: 8, height: 8, borderRadius: 2, background: enfColor(t), display: 'inline-block' }} />
                      ))}
                    </span>
                    <span className="muted">{(r.includeGroups ?? []).length} incl · {(r.excludeGroups ?? []).length} excl</span>
                    {flags.error > 0 && <span className="inline-flag error"><Icon name="alert" />{flags.error}</span>}
                    {flags.warning > 0 && <span className="inline-flag warning"><Icon name="warn" />{flags.warning}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 2 }} onClick={e => e.stopPropagation()}>
                  <button className="qb-x" title="Move up" onClick={() => move(idx, -1)} disabled={idx === 0}
                    style={idx === 0 ? { opacity: .3 } : undefined}>
                    <Icon name="chevright" style={{ width: 15, height: 15, transform: 'rotate(-90deg)' }} />
                  </button>
                  <button className="qb-x" title="Move down" onClick={() => move(idx, 1)} disabled={idx === rules.length - 1}
                    style={idx === rules.length - 1 ? { opacity: .3 } : undefined}>
                    <Icon name="chevright" style={{ width: 15, height: 15, transform: 'rotate(90deg)' }} />
                  </button>
                </div>
                <Icon name={sel ? 'chevdown' : 'chevright'} style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
              </div>
              {sel && (
                <RuleBody rule={r} groups={groups} policy={policy}
                  onUpdate={patch => update(r.id, patch)} onDelete={() => remove(r.id)} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
