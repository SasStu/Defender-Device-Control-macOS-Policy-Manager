import { describe, it, expect } from 'vitest'
import { regenerateUUID } from '../regenerateUUID'
import type { Policy } from '../types'

const GROUP_ID = 'aaaaaaaa-0000-0000-0000-000000000001'
const RULE_ID  = 'bbbbbbbb-0000-0000-0000-000000000001'

const POLICY: Policy = {
  groups: [
    {
      $type: 'device',
      id: GROUP_ID,
      name: 'All Removable Media',
      query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }] },
    },
    {
      $type: 'device',
      id: 'cccccccc-0000-0000-0000-000000000001',
      name: 'Derived Group',
      query: { $type: 'all', clauses: [{ $type: 'groupId', value: GROUP_ID }] },
    },
  ],
  rules: [
    {
      id: RULE_ID,
      name: 'Block all removable media',
      includeGroups: [GROUP_ID],
      excludeGroups: [GROUP_ID],
      entries: [
        { $type: 'removableMedia', enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] },
      ],
    },
  ],
  settings: { global: { defaultEnforcement: 'deny' } },
}

describe('regenerateUUID', () => {
  it('returns a policy where the old id is no longer present', () => {
    const { policy } = regenerateUUID(POLICY, GROUP_ID)
    const json = JSON.stringify(policy)
    expect(json).not.toContain(GROUP_ID)
  })

  it('returns a valid new UUID', () => {
    const { newId } = regenerateUUID(POLICY, GROUP_ID)
    expect(newId).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
    expect(newId).not.toBe(GROUP_ID)
  })

  it('replaces the group id declaration', () => {
    const { policy, newId } = regenerateUUID(POLICY, GROUP_ID)
    expect(policy.groups[0].id).toBe(newId)
  })

  it('replaces all includeGroups references', () => {
    const { policy, newId } = regenerateUUID(POLICY, GROUP_ID)
    expect(policy.rules[0].includeGroups).toContain(newId)
    expect(policy.rules[0].includeGroups).not.toContain(GROUP_ID)
  })

  it('replaces all excludeGroups references', () => {
    const { policy, newId } = regenerateUUID(POLICY, GROUP_ID)
    expect(policy.rules[0].excludeGroups).toContain(newId)
    expect(policy.rules[0].excludeGroups).not.toContain(GROUP_ID)
  })

  it('replaces groupId clause references in group queries', () => {
    const { policy, newId } = regenerateUUID(POLICY, GROUP_ID)
    const derivedGroup = policy.groups[1]
    const query = derivedGroup.query as { $type: string; clauses: { $type: string; value: string }[] }
    expect(query.clauses[0].value).toBe(newId)
  })

  it('replaces a rule id declaration', () => {
    const { policy, newId } = regenerateUUID(POLICY, RULE_ID)
    expect(policy.rules[0].id).toBe(newId)
    expect(policy.rules[0].id).not.toBe(RULE_ID)
  })

  it('does not mutate the original policy', () => {
    regenerateUUID(POLICY, GROUP_ID)
    expect(POLICY.groups[0].id).toBe(GROUP_ID)
    expect(POLICY.rules[0].includeGroups).toContain(GROUP_ID)
  })

  it('throws when the target UUID is not found in the policy', () => {
    expect(() => regenerateUUID(POLICY, 'ffffffff-ffff-ffff-ffff-ffffffffffff')).toThrow()
  })
})
