import { describe, it, expect } from 'vitest'
import { validatePolicy } from '../validatePolicy'

const VALID_POLICY = {
  groups: [
    {
      $type: 'device',
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      name: 'All Removable Media',
      query: { $type: 'all', clauses: [{ $type: 'primaryId', value: 'removable_media_devices' }] },
    },
  ],
  rules: [
    {
      id: 'bbbbbbbb-0000-0000-0000-000000000001',
      name: 'Block all removable media',
      includeGroups: ['aaaaaaaa-0000-0000-0000-000000000001'],
      entries: [
        { $type: 'removableMedia', enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] },
      ],
    },
  ],
  settings: { global: { defaultEnforcement: 'deny' } },
}

describe('validatePolicy', () => {
  describe('schema validation', () => {
    it('returns no errors for a valid policy', () => {
      const errors = validatePolicy(VALID_POLICY)
      expect(errors).toHaveLength(0)
    })

    it('reports an error when groups is missing', () => {
      const { groups: _groups, ...noGroups } = VALID_POLICY
      const errors = validatePolicy(noGroups)
      expect(errors.some(e => e.message.toLowerCase().includes('groups'))).toBe(true)
      expect(errors[0].severity).toBe('error')
    })

    it('reports an error when rules is missing', () => {
      const { rules: _rules, ...noRules } = VALID_POLICY
      const errors = validatePolicy(noRules)
      expect(errors.some(e => e.message.toLowerCase().includes('rules'))).toBe(true)
    })

    it('reports an error when settings is missing', () => {
      const { settings: _settings, ...noSettings } = VALID_POLICY
      const errors = validatePolicy(noSettings)
      expect(errors.some(e => e.message.toLowerCase().includes('settings'))).toBe(true)
    })

    it('reports an error when a group is missing its id field', () => {
      const bad = {
        ...VALID_POLICY,
        groups: [{ $type: 'device', name: 'No ID Group', query: { $type: 'all', clauses: [] } }],
      }
      const errors = validatePolicy(bad)
      expect(errors.length).toBeGreaterThan(0)
    })
  })

  describe('semantic validation — dangling UUID references', () => {
    it('reports an error when a rule references a group UUID that does not exist', () => {
      const policy = {
        ...VALID_POLICY,
        rules: [
          {
            ...VALID_POLICY.rules[0],
            includeGroups: ['ffffffff-dead-dead-dead-ffffffffffff'],
          },
        ],
      }
      const errors = validatePolicy(policy)
      expect(errors.some(e => e.message.includes('ffffffff-dead-dead-dead-ffffffffffff'))).toBe(true)
      expect(errors.some(e => e.severity === 'error')).toBe(true)
    })

    it('reports an error when excludeGroups references a non-existent group', () => {
      const policy = {
        ...VALID_POLICY,
        rules: [
          {
            ...VALID_POLICY.rules[0],
            excludeGroups: ['cccccccc-dead-dead-dead-cccccccccccc'],
          },
        ],
      }
      const errors = validatePolicy(policy)
      expect(errors.some(e => e.message.includes('cccccccc-dead-dead-dead-cccccccccccc'))).toBe(true)
    })

    it('reports an error when a groupId clause references a non-existent group', () => {
      const policy = {
        ...VALID_POLICY,
        groups: [
          {
            $type: 'device',
            id: 'aaaaaaaa-0000-0000-0000-000000000001',
            name: 'Derived Group',
            query: {
              $type: 'all',
              clauses: [{ $type: 'groupId', value: 'dddddddd-dead-dead-dead-dddddddddddd' }],
            },
          },
        ],
      }
      const errors = validatePolicy(policy)
      expect(errors.some(e => e.message.includes('dddddddd-dead-dead-dead-dddddddddddd'))).toBe(true)
    })
  })

  describe('semantic validation — duplicate UUIDs', () => {
    it('reports an error when two groups share the same id', () => {
      const policy = {
        ...VALID_POLICY,
        groups: [
          VALID_POLICY.groups[0],
          { ...VALID_POLICY.groups[0], name: 'Duplicate Group' },
        ],
      }
      const errors = validatePolicy(policy)
      expect(errors.some(e => e.message.includes('aaaaaaaa-0000-0000-0000-000000000001'))).toBe(true)
      expect(errors.some(e => e.message.toLowerCase().includes('duplicate'))).toBe(true)
    })

    it('reports an error when a rule id duplicates a group id', () => {
      const policy = {
        ...VALID_POLICY,
        rules: [
          { ...VALID_POLICY.rules[0], id: 'aaaaaaaa-0000-0000-0000-000000000001' },
        ],
      }
      const errors = validatePolicy(policy)
      expect(errors.some(e => e.message.includes('aaaaaaaa-0000-0000-0000-000000000001'))).toBe(true)
      expect(errors.some(e => e.message.toLowerCase().includes('duplicate'))).toBe(true)
    })
  })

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

    it('includes scope="groups" and refId=group.id on groupId clause dangling ref', () => {
      const policy = {
        ...VALID_POLICY,
        groups: [{
          $type: 'device' as const,
          id: 'aaaaaaaa-0000-0000-0000-000000000001',
          name: 'Derived',
          query: { $type: 'all' as const, clauses: [{ $type: 'groupId' as const, value: 'dddddddd-dead-dead-dead-dddddddddddd' }] },
        }],
      }
      const errors = validatePolicy(policy)
      const e = errors.find(err => err.message.includes('dddddddd-dead-dead-dead-dddddddddddd'))
      expect(e?.scope).toBe('groups')
      expect(e?.refId).toBe('aaaaaaaa-0000-0000-0000-000000000001')
    })
  })
})
