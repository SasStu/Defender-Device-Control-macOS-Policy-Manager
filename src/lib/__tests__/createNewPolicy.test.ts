import { describe, it, expect } from 'vitest'
import { createNewPolicy } from '../createNewPolicy'
import { validatePolicy } from '../validatePolicy'

const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/

describe('createNewPolicy', () => {
  it('passes schema validation with no errors', () => {
    const policy = createNewPolicy()
    const errors = validatePolicy(policy)
    expect(errors).toHaveLength(0)
  })

  it('contains at least one group and one rule', () => {
    const policy = createNewPolicy()
    expect(policy.groups.length).toBeGreaterThanOrEqual(1)
    expect(policy.rules.length).toBeGreaterThanOrEqual(1)
  })

  it('has defaultEnforcement set to deny', () => {
    const policy = createNewPolicy()
    expect(policy.settings.global?.defaultEnforcement).toBe('deny')
  })

  it('all ids are valid UUIDs', () => {
    const policy = createNewPolicy()
    for (const g of policy.groups) {
      expect(g.id).toMatch(UUID_RE)
    }
    for (const r of policy.rules) {
      expect(r.id).toMatch(UUID_RE)
    }
  })

  it('all UUIDs are unique across the policy', () => {
    const policy = createNewPolicy()
    const ids: string[] = [
      ...policy.groups.map(g => g.id),
      ...policy.rules.map(r => r.id),
    ]
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('returns a new independent policy on each call (no shared references)', () => {
    const a = createNewPolicy()
    const b = createNewPolicy()
    expect(a.groups[0].id).not.toBe(b.groups[0].id)
    expect(a.rules[0].id).not.toBe(b.rules[0].id)
  })
})
