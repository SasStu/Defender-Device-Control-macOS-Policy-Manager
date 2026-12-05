import type { Policy, Query } from './types'

function collectGroupRefs(q: Query | undefined, out: string[]): void {
  if (!q || typeof q !== 'object') return
  if (q.$type === 'not') { collectGroupRefs(q.query, out); return }
  for (const c of q.clauses ?? []) {
    if (c.$type === 'groupId') out.push(c.value)
    else if ('clauses' in c || 'query' in c) collectGroupRefs(c as Query, out)
  }
}

/**
 * IDs of groups that take effect in the policy: referenced by a rule's
 * include/exclude list, or nested (via groupId clauses) inside such a group.
 */
export function groupsReachableFromRules(policy: Pick<Policy, 'groups' | 'rules'>): Set<string> {
  const byId = new Map((policy.groups ?? []).map(g => [g.id, g]))
  const reached = new Set<string>()
  const stack: string[] = []
  for (const r of policy.rules ?? []) stack.push(...(r.includeGroups ?? []), ...(r.excludeGroups ?? []))
  while (stack.length) {
    const id = stack.pop()!
    if (reached.has(id)) continue
    reached.add(id)
    collectGroupRefs(byId.get(id)?.query, stack)
  }
  return reached
}
