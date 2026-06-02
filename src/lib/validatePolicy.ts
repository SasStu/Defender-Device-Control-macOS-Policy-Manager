import type { ValidationError } from './types'

const UUID_RE = /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/
const HEX4_RE = /^[a-fA-F0-9]{4}$/
const PRIMARY_IDS = new Set(['apple_devices', 'removable_media_devices', 'bluetooth_devices', 'portable_devices'])
const ENTRY_TYPES = new Set(['removableMedia', 'appleDevice', 'portableDevice', 'bluetoothDevice', 'generic'])
const ENTRY_ACCESS: Record<string, string[]> = {
  removableMedia:  ['read', 'write', 'execute'],
  appleDevice:     ['download_files_from_device', 'sync_content_to_device', 'backup_device', 'update_device', 'download_photos_from_device'],
  portableDevice:  ['download_files_from_device', 'send_files_to_device', 'download_photos_from_device', 'debug'],
  bluetoothDevice: ['download_files_from_device', 'send_files_to_device'],
  generic:         ['generic_read', 'generic_write', 'generic_execute'],
}
const AUDIT_TYPES = new Set(['auditAllow', 'auditDeny'])
const ENF_TYPES   = new Set(['allow', 'deny', 'auditAllow', 'auditDeny'])

type AnyObj = Record<string, unknown>
type Scope  = 'groups' | 'rules' | 'settings'

function err(
  severity: 'error' | 'warning',
  message: string,
  opts?: { path?: string; scope?: Scope; refId?: string }
): ValidationError {
  return { severity, message, ...opts }
}

function shortId(id: string): string {
  return id.length > 12 ? id.slice(0, 8) + '…' : id
}

function validateQuery(q: AnyObj, ownerName: string, errors: ValidationError[], refId: string | undefined): void {
  if (!q || typeof q !== 'object') return
  if (q['$type'] === 'not') {
    if (!q['query']) errors.push(err('error', `Group "${ownerName}": NOT must wrap a query`, { scope: 'groups', refId }))
    else validateQuery(q['query'] as AnyObj, ownerName, errors, refId)
    return
  }
  const op = q['$type'] as string
  if (!['any', 'or', 'all', 'and'].includes(op)) {
    errors.push(err('error', `Group "${ownerName}": invalid query operator "${op}"`, { scope: 'groups', refId }))
    return
  }
  const clauses = q['clauses'] as AnyObj[] | undefined
  if (!Array.isArray(clauses) || clauses.length === 0) {
    errors.push(err('error', `Group "${ownerName}": "${op}" needs at least one condition`, { scope: 'groups', refId }))
    return
  }
  for (const c of clauses) {
    const ct = c['$type'] as string
    if (['any', 'or', 'all', 'and', 'not'].includes(ct)) { validateQuery(c, ownerName, errors, refId); continue }
    if ((ct === 'vendorId' || ct === 'productId') && !HEX4_RE.test(String(c['value'] ?? '')))
      errors.push(err('error', `Group "${ownerName}": ${ct} "${c['value']}" must be 4 hex digits`, { scope: 'groups', refId }))
    if (ct === 'primaryId' && !PRIMARY_IDS.has(c['value'] as string))
      errors.push(err('error', `Group "${ownerName}": invalid device family "${c['value']}"`, { scope: 'groups', refId }))
  }
}

function validateEntry(entry: AnyObj, ruleName: string, errors: ValidationError[], refId: string | undefined): void {
  const cat = entry['$type'] as string
  if (!ENTRY_TYPES.has(cat)) {
    errors.push(err('error', `Rule "${ruleName}": entry has invalid category "${cat}"`, { scope: 'rules', refId }))
    return
  }
  const access = entry['access'] as string[] | undefined
  if (!Array.isArray(access) || access.length === 0) {
    errors.push(err('error', `Rule "${ruleName}": ${cat} entry has no access types`, { scope: 'rules', refId }))
  } else {
    for (const a of access) {
      if (!(ENTRY_ACCESS[cat] ?? []).includes(a))
        errors.push(err('error', `Rule "${ruleName}": "${a}" is not valid for ${cat}`, { scope: 'rules', refId }))
    }
  }
  const enf = entry['enforcement'] as AnyObj | undefined
  if (!enf || !enf['$type']) {
    errors.push(err('error', `Rule "${ruleName}": entry has no enforcement`, { scope: 'rules', refId }))
    return
  }
  const enfType = enf['$type'] as string
  if (!ENF_TYPES.has(enfType)) {
    errors.push(err('error', `Rule "${ruleName}": invalid enforcement "${enfType}"`, { scope: 'rules', refId }))
    return
  }
  if (AUDIT_TYPES.has(enfType)) {
    const opts = enf['options'] as unknown[] | undefined
    if (!Array.isArray(opts) || opts.length === 0)
      errors.push(err('error', `Rule "${ruleName}": ${enfType} requires at least one option`, { scope: 'rules', refId }))
  }
}

function collectQueryGroupRefs(q: AnyObj, refs: Set<string>): void {
  if (!q || typeof q !== 'object') return
  if (q['$type'] === 'not') { collectQueryGroupRefs(q['query'] as AnyObj, refs); return }
  const clauses = q['clauses'] as AnyObj[] | undefined
  if (!Array.isArray(clauses)) return
  for (const c of clauses) {
    if (c['$type'] === 'groupId' && typeof c['value'] === 'string') refs.add(c['value'])
    else if (['any', 'or', 'all', 'and', 'not'].includes(c['$type'] as string)) collectQueryGroupRefs(c, refs)
  }
}

export function validatePolicy(policy: unknown): ValidationError[] {
  const errors: ValidationError[] = []
  if (typeof policy !== 'object' || policy === null) {
    errors.push(err('error', 'Policy must be a JSON object'))
    return errors
  }
  const p = policy as AnyObj

  for (const k of ['groups', 'rules', 'settings'] as const) {
    if (!(k in p)) errors.push(err('error', `Missing required section "${k}"`, { path: k, scope: k }))
  }
  if (Array.isArray(p['groups']) && (p['groups'] as unknown[]).length === 0)
    errors.push(err('error', 'At least one group is required', { scope: 'groups' }))
  if (Array.isArray(p['rules']) && (p['rules'] as unknown[]).length === 0)
    errors.push(err('error', 'At least one rule is required', { scope: 'rules' }))

  const seen = new Map<string, string>()
  function decl(id: string | undefined, kind: string, refId: string | undefined, scope: Scope) {
    if (!id) return
    if (seen.has(id)) errors.push(err('error', `Duplicate UUID ${id} (declared more than once)`, { scope, refId }))
    else seen.set(id, kind)
  }

  const groups = (p['groups'] as AnyObj[] | undefined) ?? []
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    const name = (g['name'] as string | undefined) ?? `group #${i + 1}`
    if (g['$type'] !== 'device')
      errors.push(err('error', `Group "${name}" has invalid $type`, { scope: 'groups', refId: g['id'] as string }))
    if (!g['id'])
      errors.push(err('error', `Group "${name}" is missing an id`, { scope: 'groups' }))
    else if (!UUID_RE.test(g['id'] as string))
      errors.push(err('error', `Group "${name}" id is not a valid UUID`, { scope: 'groups', refId: g['id'] as string }))
    if (!g['name'])
      errors.push(err('warning', 'A group has no name', { scope: 'groups', refId: g['id'] as string }))
    if (!g['query'])
      errors.push(err('error', `Group "${name}" has no query`, { scope: 'groups', refId: g['id'] as string }))
    else
      validateQuery(g['query'] as AnyObj, name, errors, g['id'] as string | undefined)
    decl(g['id'] as string | undefined, 'group', g['id'] as string | undefined, 'groups')
  }

  const rules = (p['rules'] as AnyObj[] | undefined) ?? []
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i]
    const name = (r['name'] as string | undefined) ?? `rule #${i + 1}`
    if (!r['id'])
      errors.push(err('error', `Rule "${name}" is missing an id`, { scope: 'rules' }))
    else if (!UUID_RE.test(r['id'] as string))
      errors.push(err('error', `Rule "${name}" id is not a valid UUID`, { scope: 'rules', refId: r['id'] as string }))
    if (!r['name'])
      errors.push(err('warning', 'A rule has no name', { scope: 'rules', refId: r['id'] as string }))
    const entries = (r['entries'] as AnyObj[] | undefined) ?? []
    if (entries.length === 0)
      errors.push(err('error', `Rule "${name}" has no entries`, { scope: 'rules', refId: r['id'] as string }))
    const inc = (r['includeGroups'] as string[] | undefined) ?? []
    const exc = (r['excludeGroups'] as string[] | undefined) ?? []
    if (inc.length === 0 && exc.length === 0)
      errors.push(err('warning', `Rule "${name}" targets no groups (will never match)`, { scope: 'rules', refId: r['id'] as string }))
    decl(r['id'] as string | undefined, 'rule', r['id'] as string | undefined, 'rules')
    for (const entry of entries) {
      decl(entry['id'] as string | undefined, 'entry', r['id'] as string | undefined, 'rules')
      validateEntry(entry, name, errors, r['id'] as string | undefined)
    }
  }

  const groupIds = new Set(groups.map(g => g['id'] as string).filter(Boolean))
  for (const rule of rules) {
    const name = (rule['name'] as string | undefined) ?? (rule['id'] as string)
    for (const ref of (rule['includeGroups'] as string[] | undefined) ?? []) {
      if (!groupIds.has(ref))
        errors.push(err('error', `Rule "${name}" includeGroups references unknown group ${ref}`, { scope: 'rules', refId: rule['id'] as string }))
    }
    for (const ref of (rule['excludeGroups'] as string[] | undefined) ?? []) {
      if (!groupIds.has(ref))
        errors.push(err('error', `Rule "${name}" excludeGroups references unknown group ${ref}`, { scope: 'rules', refId: rule['id'] as string }))
    }
  }
  for (const group of groups) {
    const name = (group['name'] as string | undefined) ?? (group['id'] as string)
    const refs = new Set<string>()
    collectQueryGroupRefs((group['query'] as AnyObj | undefined) ?? {}, refs)
    for (const ref of refs) {
      if (!groupIds.has(ref))
        errors.push(err('error', `Group "${name}" query references unknown group ${ref}`, { scope: 'groups', refId: group['id'] as string }))
    }
  }

  const s = (p['settings'] as AnyObj | undefined) ?? {}
  const global_ = (s['global'] as AnyObj | undefined) ?? {}
  const enf = global_['defaultEnforcement'] as string | undefined
  if (enf && !['allow', 'deny'].includes(enf))
    errors.push(err('error', 'settings.global.defaultEnforcement must be "allow" or "deny"', { scope: 'settings' }))
  const ux = (s['ux'] as AnyObj | undefined) ?? {}
  const nav = ux['navigationTarget'] as string | undefined
  if (nav && !/^https?:\/\//.test(nav))
    errors.push(err('warning', 'settings.ux.navigationTarget should be a URL', { scope: 'settings' }))

  return errors
}
