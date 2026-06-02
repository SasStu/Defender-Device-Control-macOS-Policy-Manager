import { useState, useMemo, useEffect } from 'react'
import type { Policy, DeviceGroup } from '../lib/types'
import { ENTRY_CATEGORIES, PRIMARY_IDS, accessLabel } from '../lib/constants'
import { Icon } from './icons'
import { Field } from './primitives'

interface DevInput {
  primaryId: string
  vendorId: string
  productId: string
  serialNumber: string
  encryption: string
}

type AnyClause = Record<string, unknown>

function clauseMatches(clause: AnyClause, dev: DevInput): boolean {
  switch (clause['$type']) {
    case 'primaryId':   return dev.primaryId === clause['value']
    case 'vendorId':    return (dev.vendorId  || '').toLowerCase() === String(clause['value']).toLowerCase()
    case 'productId':   return (dev.productId || '').toLowerCase() === String(clause['value']).toLowerCase()
    case 'serialNumber': return dev.serialNumber === clause['value']
    case 'encryption':  return dev.encryption === clause['value']
    default:            return false
  }
}

function queryMatches(q: AnyClause, dev: DevInput, groups: DeviceGroup[], seen = new Set<string>()): boolean {
  if (!q) return false
  if (q['$type'] === 'not') return !queryMatches(q['query'] as AnyClause, dev, groups, seen)
  const all = q['$type'] === 'all' || q['$type'] === 'and'
  const clauses = (q['clauses'] as AnyClause[] | undefined) ?? []
  const test = (c: AnyClause): boolean => {
    const t = c['$type'] as string
    if (['any', 'or', 'all', 'and', 'not'].includes(t)) return queryMatches(c, dev, groups, seen)
    if (t === 'groupId') {
      const val = c['value'] as string
      if (seen.has(val)) return false
      const g = groups.find(x => x.id === val)
      if (!g) return false
      seen.add(val)
      return queryMatches(g.query as unknown as AnyClause, dev, groups, seen)
    }
    return clauseMatches(c, dev)
  }
  return all ? clauses.every(test) : clauses.some(test)
}

const ACC_FOR_FAMILY: Record<string, string[]> = {
  removable_media_devices: ENTRY_CATEGORIES[0].access,
  apple_devices:           ENTRY_CATEGORIES[1].access,
  portable_devices:        ENTRY_CATEGORIES[2].access,
  bluetooth_devices:       ENTRY_CATEGORIES[3].access,
}

interface SimulatorViewProps { policy: Policy }

export function SimulatorView({ policy }: SimulatorViewProps) {
  const groups = policy.groups ?? []
  const [dev, setDev] = useState<DevInput>({
    primaryId: 'removable_media_devices', vendorId: '0781', productId: '5583',
    serialNumber: '', encryption: 'none',
  })
  const [accessType, setAccessType] = useState('write')
  const set = (k: keyof DevInput, v: string) => setDev(d => ({ ...d, [k]: v }))

  const accList = ACC_FOR_FAMILY[dev.primaryId] ?? ENTRY_CATEGORIES[0].access
  useEffect(() => { if (!accList.includes(accessType)) setAccessType(accList[0]) }, [dev.primaryId])

  const result = useMemo(() => {
    const matchedGroups = groups.filter(g => queryMatches(g.query as unknown as AnyClause, dev, groups))
    const matchedIds    = new Set(matchedGroups.map(g => g.id))
    for (const rule of policy.rules ?? []) {
      const inc = rule.includeGroups ?? [], exc = rule.excludeGroups ?? []
      const included = inc.length === 0 || inc.some(id => matchedIds.has(id))
      const excluded  = exc.some(id => matchedIds.has(id))
      if (!included || excluded) continue
      for (const e of rule.entries ?? []) {
        const cat = ENTRY_CATEGORIES.find(c => c.type === e.$type)
        if (cat && (e.access as string[]).includes(accessType)) {
          const enfType = e.enforcement?.$type ?? 'deny'
          const verdict = (enfType === 'allow' || enfType === 'auditAllow') ? 'allow' : 'deny'
          return { verdict, rule, enf: enfType, matchedGroups, reason: `Matched rule "${rule.name}"` }
        }
      }
    }
    const def = policy.settings?.global?.defaultEnforcement ?? 'deny'
    return { verdict: def, rule: null, enf: def, matchedGroups, reason: 'No rule matched — global default' }
  }, [dev, accessType, policy, groups])

  return (
    <div className="scroll-area">
      <div className="content-head">
        <div>
          <div className="ch-title">Test a Device</div>
          <div className="ch-sub">Simulate how this policy evaluates a physical device — before you ship it</div>
        </div>
      </div>
      <div className="pad" style={{ maxWidth: 640 }}>
        <div className="card" style={{ padding: 18 }}>
          <Field label="Device family">
            <select className="select" value={dev.primaryId} onChange={e => set('primaryId', e.target.value)}>
              {PRIMARY_IDS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Vendor ID">
              <input className="input mono" maxLength={4} value={dev.vendorId} onChange={e => set('vendorId', e.target.value)} />
            </Field>
            <Field label="Product ID">
              <input className="input mono" maxLength={4} value={dev.productId} onChange={e => set('productId', e.target.value)} />
            </Field>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Serial number">
              <input className="input mono" placeholder="(optional)" value={dev.serialNumber} onChange={e => set('serialNumber', e.target.value)} />
            </Field>
            <Field label="Encryption">
              <select className="select" value={dev.encryption} onChange={e => set('encryption', e.target.value)}>
                <option value="none">Not encrypted</option>
                <option value="apfs">APFS encrypted</option>
              </select>
            </Field>
          </div>
          <Field label="Attempting to">
            <div className="seg" style={{ flexWrap: 'wrap' }}>
              {accList.map(a => (
                <button key={a} className={accessType === a ? 'on' : ''} onClick={() => setAccessType(a)}>
                  {accessLabel(a)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className={`verdict ${result.verdict === 'allow' ? 'allow' : 'deny'}`}>
          <div className="verdict-head">
            <Icon name={result.verdict === 'allow' ? 'check' : 'lock'} style={{ width: 22, height: 22 }} />
            {result.verdict === 'allow' ? 'ALLOWED' : 'BLOCKED'}
          </div>
          <div className="verdict-trace">
            <div className="trace-row" style={{ borderTop: 'none' }}>
              <span className="ti">verdict</span><span>{result.reason}</span>
            </div>
            <div className="trace-row">
              <span className="ti">matched groups</span>
              <span>{result.matchedGroups.length ? result.matchedGroups.map(g => g.name).join(', ') : '— none —'}</span>
            </div>
            <div className="trace-row">
              <span className="ti">enforcement</span><span>{result.enf}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
