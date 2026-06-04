# UI Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement the full React UI for the Defender Device Control macOS Policy Editor, wired to the existing `src/lib/*.ts` modules, pixel-faithful to the design handoff prototype.

**Architecture:** Stateless SPA — `App.tsx` holds all state (`policy`, `wrapper`, `section`, etc.). Monaco is the canonical source of truth for the policy JSON; all form views read/write through it. Validation errors carry `scope`/`refId` to power click-to-jump and inline badges.

**Tech Stack:** React 18 + Vite + TypeScript, Tailwind v4, Monaco via `@monaco-editor/react`, custom CSS from design handoff (IBM Plex Sans/Mono, amber accent, slate neutrals).

---

## Reference Files

**Design prototype** (open in browser to see live UI):
`handoff/design_handoff_policy_editor/Policy Editor.html`

**Prototype source files** (read these when implementing each component):
- `handoff/design_handoff_policy_editor/app.jsx` — App shell + state model
- `handoff/design_handoff_policy_editor/ui-core.jsx` — Icon set + Btn/Switch/Segmented/Modal
- `handoff/design_handoff_policy_editor/query-builder.jsx` — Recursive query builder
- `handoff/design_handoff_policy_editor/editors.jsx` — GroupsView, RulesView, EntryEditor
- `handoff/design_handoff_policy_editor/panels.jsx` — Settings, Validation, Simulator
- `handoff/design_handoff_policy_editor/iox.jsx` — Import/Export modals, Welcome
- `handoff/design_handoff_policy_editor/lib.js` — Data constants only (do NOT use logic from here — use `src/lib/*.ts` instead)

**CSS spec:** `handoff/design_handoff_policy_editor/styles.css` — copy verbatim; defines all custom properties and component class names used throughout.

**Existing lib modules (already implemented, do NOT rewrite logic):**
`src/lib/parseMobileconfig.ts`, `src/lib/buildMobileconfig.ts`, `src/lib/regenerateUUID.ts`, `src/lib/createNewPolicy.ts`

---

## Task 1: Upgrade `ValidationError` type with `scope` + `refId`

**Why:** The UI needs `scope` (`'groups'|'rules'|'settings'`) and `refId` (UUID) on each error to power click-to-jump navigation and inline error badges on cards.

**Files:**
- Modify: `src/lib/types.ts`

**Step 1: Add fields to `ValidationError`**

In `src/lib/types.ts`, change the `ValidationError` interface from:
```typescript
export interface ValidationError {
  severity: ValidationSeverity
  message: string
  path?: string
}
```
to:
```typescript
export interface ValidationError {
  severity: ValidationSeverity
  message: string
  path?: string
  scope?: 'groups' | 'rules' | 'settings'
  refId?: string
}
```

**Step 2: Verify existing tests still compile and pass**

Run: `npm run test:run`
Expected: `33 passed` — adding optional fields is non-breaking.

**Step 3: Commit**
```bash
git add src/lib/types.ts
git commit -m "feat: add scope and refId to ValidationError for UI navigation"
```

---

## Task 2: Rewrite `validatePolicy` with rich semantic errors

**Why:** The current Ajv-based implementation doesn't populate `scope`/`refId`. The prototype's `lib.js` `validatePolicy()` does rich per-entity checks with these fields. Port that logic to TypeScript, replacing Ajv (the manual checks cover everything needed for the UX).

**Files:**
- Rewrite: `src/lib/validatePolicy.ts`
- Modify: `src/lib/__tests__/validatePolicy.test.ts` (add 2 new tests for scope/refId)

**Step 1: Add two new tests FIRST (they will fail)**

At the bottom of `src/lib/__tests__/validatePolicy.test.ts`, add:

```typescript
describe('scope and refId on semantic errors', () => {
  it('includes scope="rules" and refId=rule.id on dangling includeGroups error', () => {
    const policy = {
      ...VALID_POLICY,
      rules: [{ ...VALID_POLICY.rules[0], includeGroups: ['ffffffff-dead-dead-dead-ffffffffffff'] }],
    }
    const errors = validatePolicy(policy)
    const e = errors.find(err => err.message.includes('ffffffff-dead-dead-dead-ffffffffffff'))
    expect(e?.scope).toBe('rules')
    expect(e?.refId).toBe(VALID_POLICY.rules[0].id)
  })

  it('includes scope="groups" and refId=group.id on group-level dangling ref', () => {
    const policy = {
      ...VALID_POLICY,
      groups: [{
        $type: 'device',
        id: 'aaaaaaaa-0000-0000-0000-000000000001',
        name: 'Derived',
        query: { $type: 'all', clauses: [{ $type: 'groupId', value: 'dddddddd-dead-dead-dead-dddddddddddd' }] },
      }],
    }
    const errors = validatePolicy(policy)
    const e = errors.find(err => err.message.includes('dddddddd-dead-dead-dead-dddddddddddd'))
    expect(e?.scope).toBe('groups')
    expect(e?.refId).toBe('aaaaaaaa-0000-0000-0000-000000000001')
  })
})
```

**Step 2: Run — confirm 2 new failures**

Run: `npm run test:run`
Expected: `33 passed, 2 failed` (scope/refId are undefined in current impl)

**Step 3: Rewrite `src/lib/validatePolicy.ts`**

Replace the entire file with this TypeScript port of `handoff/lib.js` `validatePolicy()`:

```typescript
import type { ValidationError } from './types'

const UUID_RE = /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/
const HEX4_RE = /^[a-fA-F0-9]{4}$/

const PRIMARY_IDS = new Set(['apple_devices', 'removable_media_devices', 'bluetooth_devices', 'portable_devices'])
const ENTRY_TYPES = new Set(['removableMedia', 'appleDevice', 'portableDevice', 'bluetoothDevice', 'generic'])
const ENTRY_ACCESS: Record<string, string[]> = {
  removableMedia: ['read', 'write', 'execute'],
  appleDevice: ['download_files_from_device', 'sync_content_to_device', 'backup_device', 'update_device', 'download_photos_from_device'],
  portableDevice: ['download_files_from_device', 'send_files_to_device', 'download_photos_from_device', 'debug'],
  bluetoothDevice: ['download_files_from_device', 'send_files_to_device'],
  generic: ['generic_read', 'generic_write', 'generic_execute'],
}
const AUDIT_TYPES = new Set(['auditAllow', 'auditDeny'])
const ENF_TYPES = new Set(['allow', 'deny', 'auditAllow', 'auditDeny'])

type AnyObj = Record<string, unknown>

function e(
  severity: 'error' | 'warning',
  message: string,
  opts?: { path?: string; scope?: 'groups' | 'rules' | 'settings'; refId?: string }
): ValidationError {
  return { severity, message, ...opts }
}

function shortId(id: string): string {
  return id.length > 12 ? id.slice(0, 8) + '…' : id
}

function validateQuery(
  query: AnyObj,
  ownerName: string,
  errors: ValidationError[],
  refId: string | undefined
): void {
  if (!query || typeof query !== 'object') return
  if (query['$type'] === 'not') {
    if (!query['query']) {
      errors.push(e('error', `Group "${ownerName}": NOT must wrap a query`, { scope: 'groups', refId }))
    } else {
      validateQuery(query['query'] as AnyObj, ownerName, errors, refId)
    }
    return
  }
  const op = query['$type'] as string
  if (!['any', 'or', 'all', 'and'].includes(op)) {
    errors.push(e('error', `Group "${ownerName}": invalid query operator "${op}"`, { scope: 'groups', refId }))
    return
  }
  const clauses = query['clauses'] as AnyObj[] | undefined
  if (!Array.isArray(clauses) || clauses.length === 0) {
    errors.push(e('error', `Group "${ownerName}": "${op}" needs at least one condition`, { scope: 'groups', refId }))
    return
  }
  for (const c of clauses) {
    const ct = c['$type'] as string
    if (['any', 'or', 'all', 'and', 'not'].includes(ct)) {
      validateQuery(c, ownerName, errors, refId)
      continue
    }
    if (ct === 'vendorId' || ct === 'productId') {
      if (!HEX4_RE.test(String(c['value'] ?? ''))) {
        errors.push(e('error', `Group "${ownerName}": ${ct} "${c['value']}" must be 4 hex digits`, { scope: 'groups', refId }))
      }
    }
    if (ct === 'primaryId' && !PRIMARY_IDS.has(c['value'] as string)) {
      errors.push(e('error', `Group "${ownerName}": invalid device family "${c['value']}"`, { scope: 'groups', refId }))
    }
  }
}

function validateEntry(entry: AnyObj, ruleName: string, errors: ValidationError[], refId: string | undefined): void {
  const cat = entry['$type'] as string
  if (!ENTRY_TYPES.has(cat)) {
    errors.push(e('error', `Rule "${ruleName}": entry has invalid category "${cat}"`, { scope: 'rules', refId }))
    return
  }
  const access = entry['access'] as string[] | undefined
  if (!Array.isArray(access) || access.length === 0) {
    errors.push(e('error', `Rule "${ruleName}": ${cat} entry has no access types`, { scope: 'rules', refId }))
  } else {
    const valid = ENTRY_ACCESS[cat] ?? []
    for (const a of access) {
      if (!valid.includes(a)) {
        errors.push(e('error', `Rule "${ruleName}": "${a}" is not valid for ${cat}`, { scope: 'rules', refId }))
      }
    }
  }
  const enf = entry['enforcement'] as AnyObj | undefined
  if (!enf || !enf['$type']) {
    errors.push(e('error', `Rule "${ruleName}": entry has no enforcement`, { scope: 'rules', refId }))
    return
  }
  const enfType = enf['$type'] as string
  if (!ENF_TYPES.has(enfType)) {
    errors.push(e('error', `Rule "${ruleName}": invalid enforcement "${enfType}"`, { scope: 'rules', refId }))
    return
  }
  if (AUDIT_TYPES.has(enfType)) {
    const opts = enf['options'] as unknown[] | undefined
    if (!Array.isArray(opts) || opts.length === 0) {
      errors.push(e('error', `Rule "${ruleName}": ${enfType} requires at least one option`, { scope: 'rules', refId }))
    }
  }
}

function collectQueryGroupRefs(query: AnyObj, refs: Set<string>): void {
  if (!query || typeof query !== 'object') return
  if (query['$type'] === 'not') { collectQueryGroupRefs(query['query'] as AnyObj, refs); return }
  const clauses = query['clauses'] as AnyObj[] | undefined
  if (!Array.isArray(clauses)) return
  for (const c of clauses) {
    if (c['$type'] === 'groupId' && typeof c['value'] === 'string') refs.add(c['value'])
    else if (['any', 'or', 'all', 'and', 'not'].includes(c['$type'] as string)) collectQueryGroupRefs(c, refs)
  }
}

export function validatePolicy(policy: unknown): ValidationError[] {
  const errors: ValidationError[] = []
  if (typeof policy !== 'object' || policy === null) {
    errors.push(e('error', 'Policy must be a JSON object'))
    return errors
  }
  const p = policy as AnyObj

  // Required top-level sections
  for (const k of ['groups', 'rules', 'settings'] as const) {
    if (!(k in p)) errors.push(e('error', `Missing required section "${k}"`, { path: k, scope: k }))
  }
  if (Array.isArray(p['groups']) && (p['groups'] as unknown[]).length === 0)
    errors.push(e('error', 'At least one group is required', { scope: 'groups' }))
  if (Array.isArray(p['rules']) && (p['rules'] as unknown[]).length === 0)
    errors.push(e('error', 'At least one rule is required', { scope: 'rules' }))

  const seen = new Map<string, string>()
  function decl(id: string | undefined, kind: string, refId: string | undefined, scope: 'groups' | 'rules') {
    if (!id) return
    if (seen.has(id)) {
      errors.push(e('error', `Duplicate UUID ${shortId(id)} (declared more than once)`, { scope, refId }))
    } else {
      seen.set(id, kind)
    }
  }

  // Validate groups
  const groups = (p['groups'] as AnyObj[] | undefined) ?? []
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    const name = (g['name'] as string | undefined) ?? `group #${i + 1}`
    if (g['$type'] !== 'device')
      errors.push(e('error', `Group "${name}" has invalid $type`, { scope: 'groups', refId: g['id'] as string }))
    if (!g['id'])
      errors.push(e('error', `Group "${name}" is missing an id`, { scope: 'groups' }))
    else if (!UUID_RE.test(g['id'] as string))
      errors.push(e('error', `Group "${name}" id is not a valid UUID`, { scope: 'groups', refId: g['id'] as string }))
    if (!g['name'])
      errors.push(e('warning', 'A group has no name', { scope: 'groups', refId: g['id'] as string }))
    if (!g['query'])
      errors.push(e('error', `Group "${name}" has no query`, { scope: 'groups', refId: g['id'] as string }))
    else
      validateQuery(g['query'] as AnyObj, name, errors, g['id'] as string | undefined)
    decl(g['id'] as string | undefined, 'group', g['id'] as string | undefined, 'groups')
  }

  // Validate rules
  const rules = (p['rules'] as AnyObj[] | undefined) ?? []
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i]
    const name = (r['name'] as string | undefined) ?? `rule #${i + 1}`
    if (!r['id'])
      errors.push(e('error', `Rule "${name}" is missing an id`, { scope: 'rules' }))
    else if (!UUID_RE.test(r['id'] as string))
      errors.push(e('error', `Rule "${name}" id is not a valid UUID`, { scope: 'rules', refId: r['id'] as string }))
    if (!r['name'])
      errors.push(e('warning', 'A rule has no name', { scope: 'rules', refId: r['id'] as string }))
    const entries = r['entries'] as AnyObj[] | undefined
    if (!Array.isArray(entries) || entries.length === 0)
      errors.push(e('error', `Rule "${name}" has no entries`, { scope: 'rules', refId: r['id'] as string }))
    const inc = (r['includeGroups'] as string[] | undefined) ?? []
    const exc = (r['excludeGroups'] as string[] | undefined) ?? []
    if (inc.length === 0 && exc.length === 0)
      errors.push(e('warning', `Rule "${name}" targets no groups (will never match)`, { scope: 'rules', refId: r['id'] as string }))
    decl(r['id'] as string | undefined, 'rule', r['id'] as string | undefined, 'rules')
    for (const entry of entries ?? []) {
      decl(entry['id'] as string | undefined, 'entry', r['id'] as string | undefined, 'rules')
      validateEntry(entry, name, errors, r['id'] as string | undefined)
    }
  }

  // Dangling references
  const groupIds = new Set(groups.map(g => g['id'] as string).filter(Boolean))
  for (const rule of rules) {
    const name = (rule['name'] as string | undefined) ?? (rule['id'] as string)
    for (const ref of (rule['includeGroups'] as string[] | undefined) ?? []) {
      if (!groupIds.has(ref))
        errors.push(e('error', `Rule "${name}" includeGroups references unknown group ${ref}`, { scope: 'rules', refId: rule['id'] as string }))
    }
    for (const ref of (rule['excludeGroups'] as string[] | undefined) ?? []) {
      if (!groupIds.has(ref))
        errors.push(e('error', `Rule "${name}" excludeGroups references unknown group ${ref}`, { scope: 'rules', refId: rule['id'] as string }))
    }
  }
  for (const group of groups) {
    const name = (group['name'] as string | undefined) ?? (group['id'] as string)
    const refs = new Set<string>()
    collectQueryGroupRefs((group['query'] as AnyObj | undefined) ?? {}, refs)
    for (const ref of refs) {
      if (!groupIds.has(ref))
        errors.push(e('error', `Group "${name}" query references unknown group ${ref}`, { scope: 'groups', refId: group['id'] as string }))
    }
  }

  // Settings sanity
  const s = (p['settings'] as AnyObj | undefined) ?? {}
  const global_ = (s['global'] as AnyObj | undefined) ?? {}
  const enf = global_['defaultEnforcement'] as string | undefined
  if (enf && !['allow', 'deny'].includes(enf))
    errors.push(e('error', 'settings.global.defaultEnforcement must be "allow" or "deny"', { scope: 'settings' }))
  const ux = (s['ux'] as AnyObj | undefined) ?? {}
  const nav = ux['navigationTarget'] as string | undefined
  if (nav && !/^https?:\/\//.test(nav))
    errors.push(e('warning', 'settings.ux.navigationTarget should be a URL', { scope: 'settings' }))

  return errors
}
```

**Step 4: Run all tests — expect 35 passing**

Run: `npm run test:run`
Expected: `35 passed` (33 existing + 2 new scope/refId tests)

**Step 5: Commit**
```bash
git add src/lib/types.ts src/lib/validatePolicy.ts src/lib/__tests__/validatePolicy.test.ts
git commit -m "feat: rewrite validatePolicy with scope/refId for UI navigation"
```

---

## Task 3: Create `src/lib/constants.ts`

**Why:** All form helpers (QueryBuilder, EntryEditor, SettingsView, SimulatorView) need shared data constants. Port from `handoff/lib.js` — the `PG.*` namespace constants.

**Files:**
- Create: `src/lib/constants.ts`

**Step 1: Create the file**

```typescript
// src/lib/constants.ts

export const HEX4_RE = /^[a-fA-F0-9]{4}$/

export const PRIMARY_IDS = [
  { value: 'apple_devices',           label: 'Apple devices' },
  { value: 'removable_media_devices', label: 'Removable media' },
  { value: 'bluetooth_devices',       label: 'Bluetooth devices' },
  { value: 'portable_devices',        label: 'Portable devices' },
] as const

export type PrimaryIdValue = typeof PRIMARY_IDS[number]['value']

export const CLAUSE_TYPES = [
  { type: 'primaryId',         label: 'Device family',        hint: 'Top-level device category',  valueKind: 'enum'     as const, enumKey: 'primaryId',  schema: true  },
  { type: 'vendorId',          label: 'Vendor ID',            hint: '4-digit hex, e.g. 0781',     valueKind: 'hex4'     as const,                        schema: true  },
  { type: 'productId',         label: 'Product ID',           hint: '4-digit hex, e.g. 5583',     valueKind: 'hex4'     as const,                        schema: true  },
  { type: 'serialNumber',      label: 'Serial number',        hint: 'Exact device serial',        valueKind: 'string'   as const,                        schema: true  },
  { type: 'encryption',        label: 'Encryption',           hint: 'Filesystem encryption',      valueKind: 'enum'     as const, enumKey: 'encryption', schema: true  },
  { type: 'groupId',           label: 'Member of group',      hint: 'Reference another group',    valueKind: 'groupRef' as const,                        schema: true  },
  { type: 'mediaSerialNumber', label: 'Media serial number',  hint: 'Numeric media serial',       valueKind: 'number'   as const,                        schema: false },
  { type: 'mediaProductName',  label: 'Media product name',   hint: 'Reported product name',      valueKind: 'string'   as const,                        schema: false },
  { type: 'mediaApplicationId',label: 'Media application ID', hint: 'Reported app identifier',    valueKind: 'string'   as const,                        schema: false },
]

export type ClauseValueKind = typeof CLAUSE_TYPES[number]['valueKind']

export const ENUM_VALUES: Record<string, { value: string; label: string }[]> = {
  primaryId:  PRIMARY_IDS as unknown as { value: string; label: string }[],
  encryption: [{ value: 'apfs', label: 'APFS encrypted' }],
}

export const ENTRY_CATEGORIES = [
  { type: 'removableMedia',  label: 'Removable media',  short: 'USB / SD storage',  access: ['read', 'write', 'execute'] },
  { type: 'appleDevice',     label: 'Apple device',     short: 'iPhone / iPad',     access: ['download_files_from_device', 'sync_content_to_device', 'backup_device', 'update_device', 'download_photos_from_device'] },
  { type: 'portableDevice',  label: 'Portable device',  short: 'MTP / cameras',     access: ['download_files_from_device', 'send_files_to_device', 'download_photos_from_device', 'debug'] },
  { type: 'bluetoothDevice', label: 'Bluetooth device', short: 'BT peripherals',    access: ['download_files_from_device', 'send_files_to_device'] },
  { type: 'generic',         label: 'Generic',          short: 'Fallback category', access: ['generic_read', 'generic_write', 'generic_execute'] },
] as const

export const ENFORCEMENTS = [
  { type: 'allow',      label: 'Allow',        tone: 'allow', optionsEnum: ['disable_audit_allow'],            optionsRequired: false },
  { type: 'deny',       label: 'Deny',         tone: 'deny',  optionsEnum: ['disable_audit_deny'],             optionsRequired: false },
  { type: 'auditAllow', label: 'Audit + Allow', tone: 'audit', optionsEnum: ['send_event'],                    optionsRequired: true  },
  { type: 'auditDeny',  label: 'Audit + Deny',  tone: 'audit', optionsEnum: ['send_event', 'show_notification'], optionsRequired: true },
] as const

export const FEATURE_KEYS = [
  { key: 'appleDevice',     label: 'Apple devices'     },
  { key: 'removableMedia',  label: 'Removable media'   },
  { key: 'bluetoothDevice', label: 'Bluetooth devices' },
  { key: 'portableDevice',  label: 'Portable devices'  },
  { key: 'genericDevice',   label: 'Generic devices'   },
] as const

export function accessLabel(a: string): string {
  return a.replace(/_/g, ' ')
}

export function shortId(id: string): string {
  return id.length > 12 ? id.slice(0, 8) + '…' : id
}

export function ruleSummary(
  rule: { includeGroups?: string[]; excludeGroups?: string[] },
  groups: { id: string; name: string }[]
): string {
  const groupName = (id: string) => groups.find(g => g.id === id)?.name ?? shortId(id)
  const inc = (rule.includeGroups ?? []).map(groupName)
  const exc = (rule.excludeGroups ?? []).map(groupName)
  let s = inc.length ? `Applies to devices in ${inc.join(' AND ')}` : 'Applies to all devices'
  if (exc.length) s += `, except ${exc.join(' or ')}`
  return s
}

export const CAT_ICON: Record<string, string> = {
  removableMedia: 'usb', appleDevice: 'apple', portableDevice: 'device',
  bluetoothDevice: 'bluetooth', generic: 'cube',
}

export const PRIMARY_ICON: Record<string, string> = {
  removable_media_devices: 'usb', apple_devices: 'apple',
  bluetooth_devices: 'bluetooth', portable_devices: 'device',
}
```

**Step 2: Verify no TypeScript errors**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: no output (no errors)

**Step 3: Commit**
```bash
git add src/lib/constants.ts
git commit -m "feat: add UI constants (entry categories, clause types, enforcement metadata)"
```

---

## Task 4: Create `src/lib/sampleData.ts`

**Why:** The Welcome screen needs "Open sample policy" and the App needs `defaultWrapper()` for new policies.

**Files:**
- Create: `src/lib/sampleData.ts`

**Step 1: Create the file**

```typescript
// src/lib/sampleData.ts
import type { Policy, MobileconfigWrapper } from './types'

export function defaultWrapper(): MobileconfigWrapper {
  return {
    payloadDisplayName: 'macOS Device Control',
    payloadOrganization: 'Your Organization',
    payloadUUID: crypto.randomUUID().toUpperCase(),
    payloadIdentifier: `com.example.devicecontrol.${crypto.randomUUID().slice(0, 8)}`,
    payloadScope: 'System',
    payloadRemovable: false,
    payloadVersion: 1,
    payloadType: 'com.microsoft.wdav',
    payloadDescription: 'Device Control policy for Microsoft Defender for Endpoint on macOS',
  }
}

export function sampleData(): { policy: Policy; wrapper: MobileconfigWrapper } {
  const gAllMedia    = crypto.randomUUID()
  const gEncUSB      = crypto.randomUUID()
  const gVendors     = crypto.randomUUID()
  const gApple       = crypto.randomUUID()
  const gExec        = crypto.randomUUID()
  const gBluetooth   = crypto.randomUUID()

  const policy: Policy = {
    __comments: 'Managed baseline — macOS removable media control',
    groups: [
      { $type: 'device', id: gAllMedia, name: 'All Removable Media',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }] } },
      { $type: 'device', id: gEncUSB, name: 'APFS-Encrypted Removable Media',
        query: { $type: 'all', clauses: [
          { $type: 'primaryId', value: 'removable_media_devices' },
          { $type: 'encryption', value: 'apfs' },
        ] } },
      { $type: 'device', id: gVendors, name: 'Sanctioned Vendor Drives',
        query: { $type: 'any', clauses: [
          { $type: 'vendorId', value: '0951' },
          { $type: 'vendorId', value: '0781' },
        ] } },
      { $type: 'device', id: gApple, name: 'Apple Mobile Devices',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'apple_devices' }] } },
      { $type: 'device', id: gExec, name: 'Executive Exception Devices',
        query: { $type: 'any', clauses: [
          { $type: 'serialNumber', value: 'NXP2K4LLM9' },
          { $type: 'serialNumber', value: 'C02FK13QML87' },
        ] } },
      { $type: 'device', id: gBluetooth, name: 'Bluetooth Peripherals',
        query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'bluetooth_devices' }] } },
    ],
    rules: [
      { id: crypto.randomUUID(), name: 'Block unencrypted USB storage',
        includeGroups: [gAllMedia], excludeGroups: [gEncUSB, gExec],
        entries: [{ $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'auditDeny', options: ['send_event', 'show_notification'] }, access: ['read', 'write', 'execute'] }] },
      { id: crypto.randomUUID(), name: 'Allow approved encrypted drives',
        includeGroups: [gEncUSB], excludeGroups: [],
        entries: [
          { $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'allow' }, access: ['read', 'write'] },
          { $type: 'removableMedia', id: crypto.randomUUID(), enforcement: { $type: 'auditDeny', options: ['send_event'] }, access: ['execute'] },
        ] },
      { id: crypto.randomUUID(), name: 'Audit Apple device sync & backup',
        includeGroups: [gApple],
        entries: [{ $type: 'appleDevice', id: crypto.randomUUID(), enforcement: { $type: 'auditAllow', options: ['send_event'] }, access: ['sync_content_to_device', 'backup_device', 'download_photos_from_device'] }] },
      { id: crypto.randomUUID(), name: 'Block Bluetooth file transfer',
        includeGroups: [gBluetooth],
        entries: [{ $type: 'bluetoothDevice', id: crypto.randomUUID(), enforcement: { $type: 'deny' }, access: ['download_files_from_device', 'send_files_to_device'] }] },
    ],
    settings: {
      features: {
        appleDevice: { disable: false }, removableMedia: { disable: false },
        bluetoothDevice: { disable: false }, portableDevice: { disable: true }, genericDevice: { disable: true },
      },
      global: { defaultEnforcement: 'deny' },
      ux: { navigationTarget: 'https://intranet.example.com/it/device-policy' },
    },
  }
  const wrapper = defaultWrapper()
  wrapper.payloadDisplayName = 'macOS Device Control (Managed Baseline)'
  return { policy, wrapper }
}
```

**Step 2: Run all tests (should still pass)**

Run: `npm run test:run`
Expected: `35 passed`

**Step 3: Commit**
```bash
git add src/lib/sampleData.ts
git commit -m "feat: add defaultWrapper and sampleData for welcome screen"
```

---

## Task 5: Styles, fonts, and CSS foundation

**Files:**
- Create: `src/styles.css`
- Modify: `src/index.css`
- Modify: `index.html`

**Step 1: Copy the design handoff CSS**

Copy `handoff/design_handoff_policy_editor/styles.css` verbatim to `src/styles.css`. This file contains all CSS custom properties and component class names. Do not edit it.

**Step 2: Update `src/index.css`**

Replace the entire file with:
```css
@import "tailwindcss";
@import "./styles.css";
```

**Step 3: Update `index.html` — add Google Fonts**

Add this `<link>` tag inside `<head>`, before the title:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
```

**Step 4: Update `src/App.tsx` (temporary check)**

Replace placeholder with a layout smoke-test:
```tsx
export default function App() {
  return (
    <div className="app">
      <div className="titlebar">
        <span className="brand-name">Device Control</span>
      </div>
      <div className="app-body">
        <div className="rail" />
        <div className="main" style={{ padding: 20 }}>
          <p style={{ fontFamily: 'var(--sans)', color: 'var(--ink-hi)' }}>Fonts and CSS working ✓</p>
          <p style={{ fontFamily: 'var(--mono)', color: 'var(--y)' }}>Mono font ✓</p>
        </div>
      </div>
      <div className="statusbar" />
    </div>
  )
}
```

**Step 5: Start dev server and verify**

Run: `npm run dev`
Open: http://localhost:5173

Check: slate-50 background, IBM Plex Sans text, amber accent color visible.

**Step 6: Commit**
```bash
git add src/styles.css src/index.css index.html src/App.tsx
git commit -m "feat: add design system CSS and Google Fonts"
```

---

## Task 6: Icons and UI primitives

**Reference:** `handoff/design_handoff_policy_editor/ui-core.jsx`

**Files:**
- Create: `src/components/icons.tsx`
- Create: `src/components/primitives.tsx`

**Step 1: Create `src/components/icons.tsx`**

Port `Icon`, `ICONS`, `CAT_ICON`, `PRIMARY_ICON` from `ui-core.jsx`. Key pattern:

```tsx
// src/components/icons.tsx
import type { CSSProperties } from 'react'

const ICONS: Record<string, string> = {
  dot:        '<circle cx="12" cy="12" r="3"/>',
  shield:     '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>',
  shieldcheck:'<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  // ... copy ALL entries from ui-core.jsx ICONS object verbatim
}

interface IconProps {
  name: string
  className?: string
  style?: CSSProperties
}

export function Icon({ name, className, style }: IconProps) {
  const p = ICONS[name] ?? ICONS['dot']
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: p }} />
  )
}

export const CAT_ICON: Record<string, string> = {
  removableMedia: 'usb', appleDevice: 'apple', portableDevice: 'device',
  bluetoothDevice: 'bluetooth', generic: 'cube',
}

export const PRIMARY_ICON: Record<string, string> = {
  removable_media_devices: 'usb', apple_devices: 'apple',
  bluetooth_devices: 'bluetooth', portable_devices: 'device',
}
```

Copy all 50+ icon paths from `ui-core.jsx` `ICONS` object.

**Step 2: Create `src/components/primitives.tsx`**

Port `Btn`, `Pill`, `Switch`, `Check`, `Field`, `Segmented`, `Modal` from `ui-core.jsx`. TypeScript signatures:

```tsx
// src/components/primitives.tsx
import type { ReactNode, CSSProperties } from 'react'
import { useEffect } from 'react'
import { Icon } from './icons'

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

interface PillProps { tone?: string; children: ReactNode; mono?: boolean }
export function Pill({ tone, children, mono }: PillProps) {
  return <span className={`pill ${tone ?? ''} ${mono ? 'mono' : ''}`}>{children}</span>
}

interface SwitchProps { checked: boolean; onChange: (v: boolean) => void }
export function Switch({ checked, onChange }: SwitchProps) {
  return (
    <label className="switch" onClick={e => e.stopPropagation()}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="track" /><span className="knob" />
    </label>
  )
}

interface CheckProps { on: boolean; onClick: () => void; children: ReactNode }
export function Check({ on, onClick, children }: CheckProps) {
  return (
    <button className={`check${on ? ' on' : ''}`} onClick={onClick} type="button">
      <span className="box"><Icon name="check" /></span>
      <span>{children}</span>
    </button>
  )
}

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
        <button key={o.value}
          className={(value === o.value ? 'on ' : '') + (value === o.value && toneFor ? toneFor(o.value) : '')}
          onClick={() => onChange(o.value)} title={o.desc}>
          {o.icon && <Icon name={o.icon} />}{o.label}
        </button>
      ))}
    </div>
  )
}

interface ModalProps { title: string; sub?: string; icon?: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }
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
          {icon && <div className="hh-icn" style={{ width:32, height:32, borderRadius:8, background:'var(--y-soft)', color:'var(--y)', display:'grid', placeItems:'center' }}><Icon name={icon} /></div>}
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
```

**Step 3: Verify TypeScript**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: no output

**Step 4: Commit**
```bash
git add src/components/icons.tsx src/components/primitives.tsx
git commit -m "feat: add Icon set and UI primitive components"
```

---

## Task 7: Welcome screen

**Reference:** `handoff/design_handoff_policy_editor/iox.jsx` — `Welcome` function.

**Files:**
- Create: `src/components/Welcome.tsx`

**Step 1: Create `src/components/Welcome.tsx`**

Port the `Welcome` JSX exactly. Props:
```tsx
interface WelcomeProps {
  onNew: () => void
  onSample: () => void
  onImport: () => void
  onPaste: () => void
}
```

Structure (translate JSX to TSX):
- `.welcome` wrapper → `.welcome-inner` centered column
- Amber shield mark (`.welcome-mark`)  
- H1 "Device Control Policy Editor"
- Subhead paragraph
- `.welcome-actions` 2×2 grid of `.wcard` buttons
  - "Start from blank" → `onNew`
  - "Open sample policy" → `onSample`
  - "Import .mobileconfig" → `onImport`
  - "Paste JSON" → `onPaste` (opens source view)

**Step 2: Update App.tsx to render Welcome when policy is null**

```tsx
import Welcome from './components/Welcome'
// ...
if (!policy) {
  return <Welcome onNew={...} onSample={...} onImport={...} onPaste={...} />
}
```

**Step 3: Verify in browser**

`npm run dev` — should see the amber shield + 4 action cards on load.

**Step 4: Commit**
```bash
git add src/components/Welcome.tsx src/App.tsx
git commit -m "feat: add Welcome screen with new/sample/import/paste actions"
```

---

## Task 8: JSON Source editor (Monaco)

**Reference:** `handoff/design_handoff_policy_editor/json-editor.jsx` for toolbar/footer layout (but replace the textarea with Monaco).

**Files:**
- Create: `src/components/JsonEditor.tsx`

**Step 1: Create `src/components/JsonEditor.tsx`**

```tsx
// src/components/JsonEditor.tsx
import { useCallback, useRef } from 'react'
import MonacoEditor, { type BeforeMount, type OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { Icon } from './icons'
import { Btn } from './primitives'
import SCHEMA from '../lib/deviceControlPolicySchema.json'
import type { ValidationError } from '../lib/types'

interface JsonEditorProps {
  text: string
  parseError: { message: string; line: number | null } | null
  errors: ValidationError[]
  onChange: (txt: string) => void
  onFormat: () => void
  onEditorMount: (editor: editor.IStandaloneCodeEditor) => void
}

const configureMonaco: BeforeMount = (monaco) => {
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    schemaRequest: 'ignore',
    schemas: [{
      uri: 'policy-schema://main',
      fileMatch: ['*'],
      schema: SCHEMA as object,
    }],
  })
}

export function JsonEditor({ text, parseError, errors, onChange, onFormat, onEditorMount }: JsonEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)

  const handleMount: OnMount = useCallback((ed) => {
    editorRef.current = ed
    onEditorMount(ed)
  }, [onEditorMount])

  const handleCopy = () => {
    navigator.clipboard?.writeText(text)
  }

  const lineCount = text.split('\n').length
  const isValid = !parseError && errors.filter(e => e.severity === 'error').length === 0
  const policyErrors = errors.filter(e => e.severity === 'error').length

  return (
    <div className="json-wrap">
      {/* Toolbar */}
      <div className="json-toolbar">
        <Icon name="braces" style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
        <span style={{ fontWeight: 600, color: 'var(--ink-hi)', fontSize: 13 }}>policy</span>
        <span style={{ color: 'var(--ink-dim)', fontSize: 12 }}>· JSON source</span>
        <div style={{ flex: 1 }} />
        <Btn kind="ghost" size="sm" icon="refresh" onClick={onFormat}>Format</Btn>
        <Btn kind="ghost" size="sm" icon="copy" onClick={handleCopy}>Copy</Btn>
      </div>

      {/* Monaco editor */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <MonacoEditor
          height="100%"
          language="json"
          value={text}
          onChange={val => onChange(val ?? '')}
          beforeMount={configureMonaco}
          onMount={handleMount}
          theme="vs"
          options={{
            tabSize: 2,
            insertSpaces: true,
            fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
            fontSize: 13,
            lineHeight: 21,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            lineNumbersMinChars: 3,
            padding: { top: 14, bottom: 14 },
            wordWrap: 'off',
            renderLineHighlight: 'gutter',
          }}
        />
      </div>

      {/* Status footer */}
      <div className={`json-status ${parseError ? 'bad' : isValid ? 'ok' : 'bad'}`}>
        {parseError ? (
          <>
            <Icon name="alert" style={{ width: 14, height: 14 }} />
            JSON parse error{parseError.line ? ` · line ${parseError.line}` : ''}: {parseError.message}
          </>
        ) : policyErrors > 0 ? (
          <>
            <Icon name="warn" style={{ width: 14, height: 14, color: 'var(--warn)' }} />
            <span style={{ color: 'var(--warn)' }}>{policyErrors} policy error{policyErrors !== 1 ? 's' : ''} — see Validation</span>
          </>
        ) : (
          <>
            <Icon name="check" style={{ width: 14, height: 14 }} />
            Valid JSON · schema OK · {lineCount} lines
          </>
        )}
      </div>
    </div>
  )
}
```

**Gotcha:** The `editor.IStandaloneCodeEditor` type comes from `monaco-editor`. You need to import it like:
```typescript
import type { editor } from 'monaco-editor'
```
This is available because `@monaco-editor/react` lists `monaco-editor` as a peer dependency that gets installed.

**Step 2: Create `src/components/SourceHelper.tsx`**

Port `SourceHelper` and `ValItem` from `app.jsx`. Key props:
```tsx
interface SourceHelperProps {
  errors: ValidationError[]
  parseError: { message: string; line: number | null } | null
  onJump: (item: ValidationError) => void
}
```

The `ValItem` component is used in both `SourceHelper` and `ValidationView`:
```tsx
// Export ValItem from SourceHelper.tsx so ValidationView can import it
export function ValItem({ item, onJump }: { item: ValidationError; onJump?: (item: ValidationError) => void }) { ... }
```

**Step 3: Commit**
```bash
git add src/components/JsonEditor.tsx src/components/SourceHelper.tsx
git commit -m "feat: add Monaco JSON editor and validation inspector"
```

---

## Task 9: Query builder (most complex component)

**Reference:** `handoff/design_handoff_policy_editor/query-builder.jsx` — port this almost verbatim.

**Files:**
- Create: `src/components/QueryBuilder.tsx`

**Step 1: Define types at top of file**

```tsx
// src/components/QueryBuilder.tsx
import type { Query, Clause, DeviceGroup } from '../lib/types'
import { CLAUSE_TYPES, ENUM_VALUES, HEX4_RE, PRIMARY_ICON } from '../lib/constants'
import { Icon } from './icons'

type QueryOrClause = Query | Clause

function isQueryNode(n: QueryOrClause): n is Query {
  return ['any', 'or', 'all', 'and', 'not'].includes((n as Query).$type)
}

export function newClause(type: string): Clause {
  const meta = CLAUSE_TYPES.find(c => c.type === type) ?? CLAUSE_TYPES[0]
  let value: string | number = ''
  if (meta.valueKind === 'enum') value = (ENUM_VALUES[meta.enumKey ?? '']?.[0]?.value) ?? ''
  if (meta.valueKind === 'number') value = 0
  return { $type: type, value } as unknown as Clause
}

export function newQuery(): Query {
  return { $type: 'all', clauses: [newClause('primaryId')] }
}

export function newNot(): Query {
  return { $type: 'not', query: { $type: 'any', clauses: [newClause('vendorId')] } }
}
```

**Step 2: Implement `ClauseValue`, `ClauseRow`, `QueryNode`, `QueryBuilder`**

Port each function from `query-builder.jsx` to TSX. Key TypeScript consideration:

```tsx
interface QueryNodeProps {
  node: Query
  onChange: (q: Query) => void
  onDelete?: () => void
  depth?: number
  groups: DeviceGroup[]
  selfGroupId: string
  root?: boolean
}
```

The recursive render:
- If `node.$type === 'not'` → render NOT wrapper with single child `QueryNode`
- Otherwise → binary node: render ALL/ANY toggle + children (clauses or nested QueryNodes) + add buttons

**Step 3: Commit**
```bash
git add src/components/QueryBuilder.tsx
git commit -m "feat: add recursive query builder component"
```

---

## Task 10: Groups view

**Reference:** `handoff/design_handoff_policy_editor/editors.jsx` — `GroupsView`, `queryKindLabel`, `EmptyHint`.

**Files:**
- Create: `src/components/GroupsView.tsx`

**Step 1: Define props**

```tsx
interface GroupsViewProps {
  policy: Policy
  setPolicy: (p: Policy) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  flagsFor: (scope: string, refId: string) => { error: number; warning: number }
}
```

**Step 2: Implement**

Port from `editors.jsx` `GroupsView`. Key logic:
- `addGroup()` — creates new group with `crypto.randomUUID()`, adds to `policy.groups`, selects it
- `update(id, patch)` — immutably patches one group
- `remove(id)` — filters out group (only enabled if `usageCount(id) === 0`)
- `regen(id)` — calls `regenerateUUID(policy, id)` from `src/lib/regenerateUUID.ts`, updates policy + selectedId
- `usageCount(gid)` — counts rules that include or exclude this group

**Step 3: Commit**
```bash
git add src/components/GroupsView.tsx
git commit -m "feat: add device groups editor with query builder integration"
```

---

## Task 11: Rules view + entry editor

**Reference:** `handoff/design_handoff_policy_editor/editors.jsx` — `RulesView`, `RuleBody`, `EntryEditor`, `GroupRefPicker`.

**Files:**
- Create: `src/components/RulesView.tsx`

**Step 1: Define key props and implement**

```tsx
// GroupRefPicker props
interface GroupRefPickerProps {
  label: string
  ids: string[]
  groups: DeviceGroup[]
  onChange: (ids: string[]) => void
  exclude?: string[]
}

// EntryEditor props
interface EntryEditorProps {
  entry: Entry
  onChange: (patch: Partial<Entry>) => void
  onDelete: () => void
  canDelete: boolean
}
```

**Step 2: EntryEditor notes**
- Category select changes `$type` and prunes access types no longer valid for the new category (`cat.access.filter(a => newCat.access.includes(a))`)
- Enforcement segmented control — tone classes: `allow`/`deny`/`audit`
- Options chips: shown only when enforcement has `optionsEnum.length > 0`
- Access checkboxes: use `Check` primitive, grid 2 columns

**Step 3: RulesView notes**
- Up/down arrows: `move(idx, -1)` / `move(idx, +1)` swap array elements
- `summarizeEnforcement(rule)` — returns unique `enforcement.$type` values from entries
- Enforcement dots: colored squares (`enfColor(t)`)

**Step 4: Import `ruleSummary` from `src/lib/constants.ts`** for the yellow summary line in `RuleBody`

**Step 5: Commit**
```bash
git add src/components/RulesView.tsx
git commit -m "feat: add enforcement rules editor with entry/group management"
```

---

## Task 12: Settings, Validation, and Simulator panels

**Reference:** `handoff/design_handoff_policy_editor/panels.jsx`

**Files:**
- Create: `src/components/SettingsView.tsx`
- Create: `src/components/ValidationView.tsx`
- Create: `src/components/SimulatorView.tsx`

**SettingsView (`SettingsView.tsx`)**

Three sections:
1. **Global default enforcement** — `Segmented` with allow/deny + tone
2. **Device family toggles** — map over `FEATURE_KEYS`, each row has icon + Switch + ON/OFF label. Note: toggle `ON` = `disable: false`, toggle `OFF` = `disable: true` (inverted)
3. **UX navigation target** — `Field` + text input

**ValidationView (`ValidationView.tsx`)**

Import `ValItem` from `SourceHelper.tsx`. Render:
- All-clear state when `errors.length === 0` (green shield, "Policy is valid")
- Errors section + Warnings section
- Click on `ValItem` calls `onJump(item)`

**SimulatorView (`SimulatorView.tsx`)**

Inline the evaluation logic from `panels.jsx`:
```typescript
function clauseMatches(clause: Record<string, unknown>, dev: DevInput): boolean { ... }
function queryMatches(q: Record<string, unknown>, dev: DevInput, groups: DeviceGroup[], seen?: Set<string>): boolean { ... }
```

The simulator evaluates the policy in-browser: match device to groups → find first rule that applies → first entry covering the access type → verdict.

Device input fields: Device family (select), Vendor ID (hex input), Product ID (hex input), Serial number (text), Encryption (select), Access type (segmented).

Verdict: `.verdict.allow` / `.verdict.deny` div with trace rows.

**Step commit:**
```bash
git add src/components/SettingsView.tsx src/components/ValidationView.tsx src/components/SimulatorView.tsx
git commit -m "feat: add settings, validation, and device simulator panels"
```

---

## Task 13: Import and Export modals

**Reference:** `handoff/design_handoff_policy_editor/iox.jsx` — `ExportModal`, `ImportModal`.

**Files:**
- Create: `src/components/ExportModal.tsx`
- Create: `src/components/ImportModal.tsx`

**ExportModal**

```tsx
interface ExportModalProps {
  policy: Policy
  wrapper: MobileconfigWrapper
  setWrapper: (w: MobileconfigWrapper) => void
  errors: ValidationError[]
  onClose: () => void
  toast: (msg: string, kind: 'ok' | 'err') => void
}
```

Key behavior:
- `useMemo` to compute `xml = buildMobileconfig(policy, wrapper)` 
- Error count badge in footer — gates download with warning but doesn't block it
- "Download profile" — creates `Blob`, `URL.createObjectURL`, synthetic `<a>` click, then `URL.revokeObjectURL`
- Filename: `${wrapper.payloadIdentifier.split('.').at(-1)}.mobileconfig`
- "Copy XML" — `navigator.clipboard.writeText(xml)`
- Dark code preview: `<pre className="code-block">{xml}</pre>`

**ImportModal**

```tsx
interface ImportModalProps {
  onClose: () => void
  onImport: (result: { policy: Policy; wrapper: MobileconfigWrapper }) => void
  toast: (msg: string, kind: 'ok' | 'err') => void
}
```

Key behavior:
- Drag-and-drop + file picker via hidden `<input type="file">`
- `FileReader.readAsText(file)` → `parseMobileconfig(text)` from `src/lib/parseMobileconfig.ts`
- Inline error display on parse failure (`.val-item.error`)
- Accepts `.mobileconfig`, `.xml`, `.plist`

**Commit:**
```bash
git add src/components/ExportModal.tsx src/components/ImportModal.tsx
git commit -m "feat: add import/export modals with mobileconfig parsing and download"
```

---

## Task 14: Full `App.tsx` shell

**Reference:** `handoff/design_handoff_policy_editor/app.jsx`

**Files:**
- Rewrite: `src/App.tsx`

**Step 1: State shape**

```typescript
const [policy, setPolicy] = useState<Policy | null>(null)
const [wrapper, setWrapper] = useState<MobileconfigWrapper>(defaultWrapper)
const [jsonText, setJsonText] = useState('')
const [parseError, setParseError] = useState<{ message: string; line: number | null } | null>(null)
const [section, setSection] = useState<'source'|'groups'|'rules'|'settings'|'simulator'|'validation'>('source')
const [selectedId, setSelectedId] = useState<string | null>(null)
const [dirty, setDirty] = useState(false)
const [modal, setModal] = useState<'export'|'import'|null>(null)
const [toasts, setToasts] = useState<{ id: number; msg: string; kind: 'ok'|'err' }[]>([])

const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
const lastJsonFromPolicy = useRef('')
```

**Step 2: Key callbacks**

```typescript
const loadPolicy = useCallback((p: Policy, w: MobileconfigWrapper, goto = 'source') => {
  setPolicy(p)
  setWrapper(w)
  const txt = JSON.stringify(p, null, 2)
  lastJsonFromPolicy.current = txt
  setJsonText(txt)
  editorRef.current?.setValue(txt)  // update Monaco imperatively
  setParseError(null)
  setDirty(false)
  setSection(goto as typeof section)
  setSelectedId(null)
}, [])

const updatePolicy = useCallback((p: Policy) => {
  setPolicy(p)
  const txt = JSON.stringify(p, null, 2)
  lastJsonFromPolicy.current = txt
  setJsonText(txt)
  editorRef.current?.setValue(txt)  // update Monaco imperatively
  setDirty(true)
}, [])

const onJsonChange = useCallback((txt: string) => {
  setJsonText(txt)
  setDirty(true)
  try {
    const p = JSON.parse(txt) as Policy
    setPolicy(p)
    lastJsonFromPolicy.current = txt
    setParseError(null)
  } catch (err) {
    const msg = (err as SyntaxError).message
    const m = /position (\d+)/.exec(msg)
    const line = m ? txt.slice(0, Number(m[1])).split('\n').length : null
    setParseError({ message: msg.replace(/ in JSON.*/, ''), line })
  }
}, [])
```

**Step 3: Derived state**

```typescript
const errors = useMemo(() => policy ? validatePolicy(policy) : [], [policy])
const errCount = errors.filter(e => e.severity === 'error').length
const warnCount = errors.filter(e => e.severity === 'warning').length

const flagsFor = useCallback((scope: string, refId: string) => {
  let error = 0, warning = 0
  for (const e of errors) {
    if (e.scope === scope && e.refId === refId) {
      if (e.severity === 'error') error++
      else warning++
    }
  }
  return { error, warning }
}, [errors])

const jumpTo = useCallback((item: ValidationError) => {
  if (item.scope === 'groups') { setSection('groups'); setSelectedId(item.refId ?? null) }
  else if (item.scope === 'rules') { setSection('rules'); setSelectedId(item.refId ?? null) }
  else if (item.scope === 'settings') setSection('settings')
  else setSection('source')
}, [])
```

**Step 4: ⌘/Ctrl+S keyboard shortcut**

```typescript
useEffect(() => {
  const h = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (policy) setModal('export') }
  }
  window.addEventListener('keydown', h)
  return () => window.removeEventListener('keydown', h)
}, [policy])
```

**Step 5: Toast helper**

```typescript
const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
  const id = Date.now()
  setToasts(t => [...t, { id, msg, kind }])
  setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2600)
}, [])
```

**Step 6: Full JSX structure**

Follow `app.jsx` exactly:
1. `<div className="app">` (grid: titlebar / body / statusbar)
2. **Titlebar:** brand mark + "Device Control" name | doc title + dirty dot | spacer | Test/Import/Export buttons
3. **Rail (left 264px):** nav items (6 sections with badges) + divider + Outline tree (groups + rules, each with error dot) + footer "Reset to sample" button
4. **Main:** `editor-col` (section views) + `helper-col` (SourceHelper, only on source view)
5. **Status bar:** errors count (clickable, red if >0) | warnings | groups·rules count | spacer | JSON ok/invalid | com.microsoft.wdav | macOS · System

**Step 7: Run dev server + smoke test all sections**

```bash
npm run dev
```

Test:
- [ ] Welcome → Start from blank → opens Groups with 1 group
- [ ] Open sample → JSON Source view shows well-formatted JSON
- [ ] Edit JSON → Monaco squiggles on schema errors
- [ ] Groups view → expand group → edit name → JSON updates
- [ ] Rules view → expand rule → change enforcement → JSON updates
- [ ] Settings → toggle device family → JSON updates
- [ ] Validation → click error → jumps to correct section
- [ ] ⌘/Ctrl+S → Export modal opens
- [ ] Export → download a .mobileconfig file
- [ ] Import → re-import the downloaded file → same policy

**Step 8: Run all tests (still passing)**

```bash
npm run test:run
```
Expected: `35 passed`

**Step 9: Commit**
```bash
git add src/App.tsx
git commit -m "feat: complete App shell with two-way JSON/form sync and full routing"
```

---

## Task 15: Final polish

**Files:** Various

**Checklist:**
- [ ] Nav badge counts correct (groups count, rules count, validation badge red/amber/0)
- [ ] Outline tree: error dot (red square) on groups/rules with errors
- [ ] Rule reorder arrows: disabled at boundaries (first up arrow, last down arrow)
- [ ] Group "Delete" disabled while group referenced by ≥1 rule
- [ ] `dirty` dot (amber •) in titlebar when changes unsaved
- [ ] Toast animations (`animation: toastin .2s ease` from styles.css)
- [ ] Simulator: access type segmented resets to valid option when device family changes

**Commit:**
```bash
git add -A
git commit -m "feat: polish navigation, badges, guards, and interaction details"
```

---

## TypeScript Gotchas

1. **`noUnusedLocals`** — every imported name must be used. If you import something "just in case", delete it.
2. **`noUnusedParameters`** — prefix unused params with `_`: `_event`, `_idx`.
3. **`strictNullChecks`** — `policy` starts as `null`. All policy-reading code must be inside `if (policy)` guards.
4. **`monaco-editor` types** — use `import type { editor } from 'monaco-editor'` for the editor instance type; don't import the runtime.
5. **JSON schema import** — `import SCHEMA from '../lib/deviceControlPolicySchema.json'` requires `"resolveJsonModule": true` in `tsconfig.app.json` (already set).
6. **`@tailwindcss/vite`** — Tailwind v4; `@import "tailwindcss"` in CSS, no `tailwind.config.js` needed.
