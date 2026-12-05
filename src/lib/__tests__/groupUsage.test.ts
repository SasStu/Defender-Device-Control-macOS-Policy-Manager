import { describe, it, expect } from 'vitest'
import { groupsReachableFromRules } from '../groupUsage'
import type { DeviceGroup, Policy as FullPolicy, Query } from '../types'

const g = (id: string, query: Query = { $type: 'all', clauses: [] }): DeviceGroup =>
  ({ $type: 'device', id, name: id, query })
const ref = (id: string) => ({ $type: 'groupId' as const, value: id })
type Policy = Pick<FullPolicy, 'groups' | 'rules'>

describe('groupsReachableFromRules', () => {
  it('marks groups referenced directly by include and exclude lists', () => {
    const p: Policy = {
      groups: [g('a'), g('b'), g('c')],
      rules: [{ id: 'r', name: 'r', includeGroups: ['a'], excludeGroups: ['b'], entries: [] }],
    }
    expect([...groupsReachableFromRules(p)].sort()).toEqual(['a', 'b'])
  })

  it('follows groupId clauses transitively, including inside nested and NOT queries', () => {
    const p: Policy = {
      groups: [
        g('a', { $type: 'all', clauses: [{ $type: 'any', clauses: [ref('b')] }] }),
        g('b', { $type: 'not', query: { $type: 'all', clauses: [ref('c')] } }),
        g('c'),
        g('d', { $type: 'all', clauses: [ref('c')] }),
      ],
      rules: [{ id: 'r', name: 'r', includeGroups: ['a'], entries: [] }],
    }
    expect([...groupsReachableFromRules(p)].sort()).toEqual(['a', 'b', 'c'])
  })

  it('does not count nesting inside an unused group as usage', () => {
    const p: Policy = {
      groups: [g('a', { $type: 'all', clauses: [ref('b')] }), g('b')],
      rules: [],
    }
    expect(groupsReachableFromRules(p).size).toBe(0)
  })

  it('terminates on circular group references', () => {
    const p: Policy = {
      groups: [
        g('a', { $type: 'all', clauses: [ref('b')] }),
        g('b', { $type: 'all', clauses: [ref('a')] }),
      ],
      rules: [{ id: 'r', name: 'r', includeGroups: ['a'], entries: [] }],
    }
    expect([...groupsReachableFromRules(p)].sort()).toEqual(['a', 'b'])
  })
})
