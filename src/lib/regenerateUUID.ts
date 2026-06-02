import type { Policy, Query } from './types'

function newUUID(): string {
  return crypto.randomUUID()
}

function replaceInQuery(query: Query, oldId: string, newId: string): Query {
  if (query.$type === 'not') {
    return { ...query, query: replaceInQuery(query.query, oldId, newId) }
  }
  return {
    ...query,
    clauses: query.clauses.map(clause => {
      if ('clauses' in clause || 'query' in clause) {
        return replaceInQuery(clause as Query, oldId, newId)
      }
      if (clause.$type === 'groupId' && clause.value === oldId) {
        return { ...clause, value: newId }
      }
      return clause
    }),
  }
}

export function regenerateUUID(policy: Policy, targetId: string): { policy: Policy; newId: string } {
  const allIds = new Set<string>()
  policy.groups.forEach(g => allIds.add(g.id))
  policy.rules.forEach(r => {
    allIds.add(r.id)
    r.entries.forEach(e => { if (e.id) allIds.add(e.id) })
  })

  if (!allIds.has(targetId)) {
    throw new Error(`UUID ${targetId} not found in policy`)
  }

  const newId = newUUID()

  const groups = policy.groups.map(g => ({
    ...g,
    id: g.id === targetId ? newId : g.id,
    query: replaceInQuery(g.query, targetId, newId),
  }))

  const rules = policy.rules.map(r => ({
    ...r,
    id: r.id === targetId ? newId : r.id,
    includeGroups: r.includeGroups?.map(ref => ref === targetId ? newId : ref),
    excludeGroups: r.excludeGroups?.map(ref => ref === targetId ? newId : ref),
    entries: r.entries.map(e => ({
      ...e,
      id: e.id === targetId ? newId : e.id,
    })),
  }))

  return { policy: { ...policy, groups, rules }, newId }
}
