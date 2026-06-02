import { Icon } from './icons'
import { CAT_ICON as _CAT_ICON, PRIMARY_ICON, CLAUSE_TYPES, ENUM_VALUES, HEX4_RE } from '../lib/constants'
import type { Query, DeviceGroup } from '../lib/types'

// suppress unused import warning
void _CAT_ICON

type AnyNode = Query | Record<string, unknown>

function isQueryNode(n: AnyNode): n is Query {
  return ['any', 'or', 'all', 'and', 'not'].includes((n as Query).$type)
}

export function newClause(type: string): Record<string, unknown> {
  const meta = CLAUSE_TYPES.find(c => c.type === type) ?? CLAUSE_TYPES[0]
  let value: string | number = ''
  if (meta.valueKind === 'enum') value = ENUM_VALUES[meta.enumKey ?? '']?.[0]?.value ?? ''
  if (meta.valueKind === 'number') value = 0
  return { $type: type, value }
}

export function newQuery(): Query {
  return { $type: 'all', clauses: [newClause('primaryId') as never] }
}

export function newNot(): Query {
  return { $type: 'not', query: { $type: 'any', clauses: [newClause('vendorId') as never] } }
}

// ── ClauseValue ──────────────────────────────────────────────────────────────
interface ClauseValueProps {
  clause: Record<string, unknown>
  onChange: (c: Record<string, unknown>) => void
  groups: DeviceGroup[]
  selfGroupId: string
}

function ClauseValue({ clause, onChange, groups, selfGroupId }: ClauseValueProps) {
  const meta = CLAUSE_TYPES.find(c => c.type === clause['$type'])
  if (!meta) return null

  if (meta.valueKind === 'enum') {
    const opts = ENUM_VALUES[meta.enumKey ?? ''] ?? []
    return (
      <select className="csel" value={clause['value'] as string}
        onChange={e => onChange({ ...clause, value: e.target.value })} style={{ maxWidth: 170 }}>
        {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  }

  if (meta.valueKind === 'groupRef') {
    const others = groups.filter(g => g.id !== selfGroupId)
    return (
      <select className="csel" value={clause['value'] as string}
        onChange={e => onChange({ ...clause, value: e.target.value })} style={{ maxWidth: 200 }}>
        <option value="">— select group —</option>
        {others.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    )
  }

  const isHex = meta.valueKind === 'hex4'
  const bad   = isHex && clause['value'] && !HEX4_RE.test(String(clause['value']))
  return (
    <input
      className="cval"
      value={clause['value'] as string}
      placeholder={meta.hint}
      maxLength={isHex ? 4 : undefined}
      type={meta.valueKind === 'number' ? 'number' : 'text'}
      style={bad ? { borderColor: 'var(--deny)' } : undefined}
      onChange={e => {
        const v = meta.valueKind === 'number'
          ? (e.target.value === '' ? '' : Number(e.target.value))
          : e.target.value
        onChange({ ...clause, value: v })
      }}
    />
  )
}

// ── ClauseRow ─────────────────────────────────────────────────────────────────
interface ClauseRowProps {
  clause: Record<string, unknown>
  onChange: (c: Record<string, unknown>) => void
  onDelete: () => void
  groups: DeviceGroup[]
  selfGroupId: string
}

function ClauseRow({ clause, onChange, onDelete, groups, selfGroupId }: ClauseRowProps) {
  const primaryId = clause['$type'] === 'primaryId' ? (clause['value'] as string) : ''
  return (
    <div className="qb-clause">
      {primaryId && PRIMARY_ICON[primaryId] &&
        <Icon name={PRIMARY_ICON[primaryId]} style={{ width: 14, height: 14, color: 'var(--ink-mid)', flex: 'none' }} />}
      <select className="csel ckey" value={clause['$type'] as string}
        onChange={e => onChange(newClause(e.target.value))} style={{ color: 'var(--y-deep)' }}>
        {CLAUSE_TYPES.map(c => (
          <option key={c.type} value={c.type}>{c.label}{c.schema ? '' : ' (ext)'}</option>
        ))}
      </select>
      <span className="qb-conn">is</span>
      <ClauseValue clause={clause} onChange={onChange} groups={groups} selfGroupId={selfGroupId} />
      <div className="qb-spacer" />
      <span className="qb-x" title="Remove condition" onClick={onDelete}>
        <Icon name="x" style={{ width: 14, height: 14 }} />
      </span>
    </div>
  )
}

// ── QueryNode ─────────────────────────────────────────────────────────────────
interface QueryNodeProps {
  node: Query
  onChange: (q: Query) => void
  onDelete?: () => void
  depth?: number
  groups: DeviceGroup[]
  selfGroupId: string
  root?: boolean
}

export function QueryNode({ node, onChange, onDelete, depth = 0, groups, selfGroupId, root }: QueryNodeProps) {
  if (node.$type === 'not') {
    return (
      <div className="qb-group not">
        <div className="qb-grouphead">
          <span className="qb-not-badge">NOT</span>
          <span className="qb-conn">none of the following may match</span>
          <div className="qb-spacer" />
          {!root && (
            <span className="qb-x" title="Remove NOT" onClick={onDelete}>
              <Icon name="x" style={{ width: 14, height: 14 }} />
            </span>
          )}
        </div>
        <div className="qb-children">
          <QueryNode
            node={node.query!}
            depth={depth + 1}
            groups={groups}
            selfGroupId={selfGroupId}
            onChange={q => onChange({ ...node, query: q })}
          />
        </div>
      </div>
    )
  }

  const clauses = (node.clauses ?? []) as AnyNode[]
  const all = node.$type === 'all' || node.$type === 'and'

  const setClause = (i: number, c: AnyNode) =>
    onChange({ ...node, clauses: clauses.map((x, j) => (j === i ? c : x)) as never[] })
  const delAt = (i: number) =>
    onChange({ ...node, clauses: clauses.filter((_, j) => j !== i) as never[] })
  const add = (c: AnyNode) =>
    onChange({ ...node, clauses: [...clauses, c] as never[] })

  return (
    <div className={`qb-group depth${Math.min(depth, 2)}`}>
      <div className="qb-grouphead">
        <div className="qb-op">
          <button className={all ? 'on' : ''} onClick={() => onChange({ ...node, $type: 'all' })}>ALL</button>
          <button className={!all ? 'on' : ''} onClick={() => onChange({ ...node, $type: 'any' })}>ANY</button>
        </div>
        <span className="qb-conn">{all ? 'of these must match (AND)' : 'of these may match (OR)'}</span>
        <div className="qb-spacer" />
        {!root && (
          <span className="qb-x" title="Remove group" onClick={onDelete}>
            <Icon name="x" style={{ width: 14, height: 14 }} />
          </span>
        )}
      </div>
      <div className="qb-children">
        {clauses.map((c, i) => (
          <div key={i}>
            {i > 0 && <div className="qb-conn" style={{ margin: '1px 0 1px 6px' }}>{all ? 'and' : 'or'}</div>}
            {isQueryNode(c)
              ? <QueryNode node={c as Query} depth={depth + 1} groups={groups} selfGroupId={selfGroupId}
                  onChange={q => setClause(i, q)} onDelete={() => delAt(i)} />
              : <ClauseRow clause={c as Record<string, unknown>} groups={groups} selfGroupId={selfGroupId}
                  onChange={nc => setClause(i, nc)} onDelete={() => delAt(i)} />}
          </div>
        ))}
        {clauses.length === 0 && (
          <div className="muted" style={{ fontSize: 11.5, padding: '4px 6px' }}>No conditions — this group matches nothing.</div>
        )}
        <div className="qb-add">
          <button className="qb-addbtn" onClick={() => add(newClause('primaryId'))}>
            <Icon name="plus" style={{ width: 12, height: 12 }} />condition
          </button>
          <button className="qb-addbtn" onClick={() => add(newQuery())}>
            <Icon name="layers" style={{ width: 12, height: 12 }} />nested group
          </button>
          <button className="qb-addbtn" onClick={() => add(newNot())}>
            <Icon name="unlink" style={{ width: 12, height: 12 }} />NOT group
          </button>
        </div>
      </div>
    </div>
  )
}

// ── QueryBuilder ──────────────────────────────────────────────────────────────
interface QueryBuilderProps {
  query: Query
  onChange: (q: Query) => void
  groups: DeviceGroup[]
  selfGroupId: string
}

export function QueryBuilder({ query, onChange, groups, selfGroupId }: QueryBuilderProps) {
  return (
    <div className="qb">
      <QueryNode node={query} root onChange={onChange} groups={groups} selfGroupId={selfGroupId} depth={0} />
    </div>
  )
}
