import { useMemo, useRef } from 'react'
import type { Policy, DeviceGroup, ValidationError } from '../lib/types'
import { regenerateUUID } from '../lib/regenerateUUID'
import { groupsReachableFromRules } from '../lib/groupUsage'
import { shortId } from '../lib/constants'
import { Icon } from './icons'
import { Btn, Field, useRevealEntity } from './primitives'
import { QueryBuilder, newQuery } from './QueryBuilder'

interface GroupsViewProps {
  policy: Policy
  setPolicy: (p: Policy) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  flagsFor: (scope: string, refId: string) => { error: number; warning: number }
  onGoToRules: () => void
}

function queryKindLabel(q: DeviceGroup['query'] | undefined): string {
  if (!q) return 'empty'
  if (q.$type === 'not') return 'NOT'
  const n = (q.clauses?.length ?? 0)
  return `${q.$type.toUpperCase()} · ${n} cond`
}

function EmptyHint({ icon, title, body, action }: { icon: string; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 30px', color: 'var(--ink-mid)' }}>
      <div style={{ width: 52, height: 52, borderRadius: 13, background: 'var(--bg-2)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', margin: '0 auto 16px', color: 'var(--ink-dim)' }}>
        <Icon name={icon} style={{ width: 24, height: 24 }} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-hi)', marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13.5, maxWidth: 380, margin: '0 auto 20px', lineHeight: 1.5 }}>{body}</div>
      {action}
    </div>
  )
}

export { EmptyHint }

export function GroupsView({ policy, setPolicy, selectedId, onSelect, flagsFor, onGoToRules }: GroupsViewProps) {
  const groups = policy.groups ?? []
  const reachable = useMemo(() => groupsReachableFromRules(policy), [policy])
  const focusId = useRef<string | null>(null)
  useRevealEntity(selectedId, focusId)

  const addGroup = () => {
    const g: DeviceGroup = { $type: 'device', id: crypto.randomUUID(), name: 'New Group', query: newQuery() }
    setPolicy({ ...policy, groups: [...groups, g] })
    focusId.current = g.id
    onSelect(g.id)
  }

  const update = (id: string, patch: Partial<DeviceGroup>) =>
    setPolicy({ ...policy, groups: groups.map(g => g.id === id ? { ...g, ...patch } : g) })

  const remove = (id: string) =>
    setPolicy({ ...policy, groups: groups.filter(g => g.id !== id) })

  const regen = (id: string) => {
    const r = regenerateUUID(policy, id)
    setPolicy(r.policy)
    onSelect(r.newId)
  }

  const usageCount = (gid: string) =>
    (policy.rules ?? []).filter(r =>
      (r.includeGroups ?? []).includes(gid) || (r.excludeGroups ?? []).includes(gid)
    ).length

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Device Groups</div>
          <div className="ch-sub">Reusable device matchers — referenced by rules and nested in other groups</div>
        </div>
        <div className="ch-actions">
          <Btn kind="primary" icon="plus" onClick={addGroup}>New group</Btn>
        </div>
      </div>
      <div className="pad">
        {groups.length === 0 && (
          <EmptyHint icon="group" title="No device groups yet"
            body="Groups describe which physical devices a rule targets. Create one to begin."
            action={<Btn kind="primary" icon="plus" onClick={addGroup}>New group</Btn>} />
        )}
        {groups.map(g => {
          const flags = flagsFor('groups', g.id)
          const sel = selectedId === g.id
          const used = usageCount(g.id)
          return (
            <div key={g.id} data-entity-id={g.id} className={`card entity${sel ? ' sel' : ''}`}>
              <div className="entity-head" onClick={() => onSelect(sel ? null : g.id)}>
                <div className="entity-glyph"><Icon name="group" /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="entity-title">{g.name || <span className="muted">Untitled group</span>}</div>
                  <div className="entity-meta">
                    <span className="entity-id">{shortId(g.id)}</span>
                    <span>·</span>
                    <span>{used} rule{used !== 1 ? 's' : ''}</span>
                    <span>·</span>
                    <span style={{ textTransform: 'uppercase', letterSpacing: '.5px', fontSize: 11 }}>{queryKindLabel(g.query)}</span>
                    {flags.error > 0 && <span className="inline-flag error"><Icon name="alert" />{flags.error}</span>}
                    {flags.warning > 0 && <span className="inline-flag warning"><Icon name="warn" />{flags.warning}</span>}
                  </div>
                </div>
                {!reachable.has(g.id) && (
                  <button type="button" className="inline-flag warning unused-flag"
                    title="This group has no effect until a rule includes or excludes it. Click to open Rules."
                    onClick={e => { e.stopPropagation(); onGoToRules() }}>
                    <Icon name="warn" />Not used in any rule · Add to a rule<Icon name="chevright" />
                  </button>
                )}
                <Icon name={sel ? 'chevdown' : 'chevright'} style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
              </div>
              {sel && (
                <div className="entity-body">
                  <div style={{ display: 'flex', gap: 12, margin: '14px 0' }}>
                    <Field label="Group name">
                      <input className="input" data-autofocus value={g.name || ''} onChange={e => update(g.id, { name: e.target.value })} />
                    </Field>
                  </div>
                  <div className="subhead">Match conditions</div>
                  <QueryBuilder
                    query={g.query ?? newQuery()}
                    selfGroupId={g.id}
                    groups={groups}
                    onChange={q => update(g.id, { query: q })}
                  />
                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <Btn kind="ghost" size="sm" icon="refresh" onClick={() => regen(g.id)}
                      title="Regenerate UUID and update all references">Regenerate UUID</Btn>
                    <div style={{ flex: 1 }} />
                    <Btn kind="ghost" size="sm" className="danger" icon="trash"
                      onClick={() => { remove(g.id); onSelect(null) }}
                      disabled={used > 0}
                      title={used > 0 ? 'Remove from rules first' : 'Delete group'}>Delete</Btn>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export type { ValidationError }
