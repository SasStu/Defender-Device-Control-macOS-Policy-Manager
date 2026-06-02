import Ajv from 'ajv/dist/2019'
import addFormats from 'ajv-formats'
import type { ValidationError } from './types'
import SCHEMA from './deviceControlPolicySchema.json'

const ajv = new Ajv({ allErrors: true, strict: false })
addFormats(ajv)
const validateSchema = ajv.compile(SCHEMA)

type AnyObject = Record<string, unknown>

function collectGroupIds(policy: AnyObject): Set<string> {
  const ids = new Set<string>()
  const groups = policy['groups'] as AnyObject[] | undefined
  if (!Array.isArray(groups)) return ids
  for (const g of groups) {
    if (typeof g['id'] === 'string') ids.add(g['id'])
  }
  return ids
}

function collectAllDeclaredIds(policy: AnyObject): Map<string, string> {
  // Maps uuid -> kind ('group', 'rule', 'entry')
  const ids = new Map<string, string>()
  const groups = policy['groups'] as AnyObject[] | undefined
  const rules = policy['rules'] as AnyObject[] | undefined

  if (Array.isArray(groups)) {
    for (const g of groups) {
      if (typeof g['id'] === 'string') ids.set(g['id'], 'group')
    }
  }
  if (Array.isArray(rules)) {
    for (const r of rules) {
      if (typeof r['id'] === 'string') ids.set(r['id'], 'rule')
      const entries = r['entries'] as AnyObject[] | undefined
      if (Array.isArray(entries)) {
        for (const e of entries) {
          if (typeof e['id'] === 'string') ids.set(e['id'], 'entry')
        }
      }
    }
  }
  return ids
}

function findDuplicateIds(policy: AnyObject): ValidationError[] {
  const seen = new Map<string, string>()
  const errors: ValidationError[] = []

  const groups = policy['groups'] as AnyObject[] | undefined
  const rules = policy['rules'] as AnyObject[] | undefined

  if (Array.isArray(groups)) {
    for (const g of groups) {
      const id = g['id'] as string | undefined
      if (!id) continue
      if (seen.has(id)) {
        errors.push({ severity: 'error', message: `Duplicate UUID ${id} (declared in multiple groups/rules/entries)` })
      } else {
        seen.set(id, 'group')
      }
    }
  }
  if (Array.isArray(rules)) {
    for (const r of rules) {
      const id = r['id'] as string | undefined
      if (!id) continue
      if (seen.has(id)) {
        errors.push({ severity: 'error', message: `Duplicate UUID ${id} (declared in multiple groups/rules/entries)` })
      } else {
        seen.set(id, 'rule')
      }
      const entries = r['entries'] as AnyObject[] | undefined
      if (Array.isArray(entries)) {
        for (const e of entries) {
          const eid = e['id'] as string | undefined
          if (!eid) continue
          if (seen.has(eid)) {
            errors.push({ severity: 'error', message: `Duplicate UUID ${eid} (declared in multiple groups/rules/entries)` })
          } else {
            seen.set(eid, 'entry')
          }
        }
      }
    }
  }
  return errors
}

function collectQueryGroupRefs(query: AnyObject, refs: Set<string>): void {
  if (query['$type'] === 'not') {
    const inner = query['query'] as AnyObject | undefined
    if (inner) collectQueryGroupRefs(inner, refs)
    return
  }
  const clauses = query['clauses'] as AnyObject[] | undefined
  if (!Array.isArray(clauses)) return
  for (const clause of clauses) {
    if (clause['$type'] === 'groupId' && typeof clause['value'] === 'string') {
      refs.add(clause['value'])
    } else if (['any', 'or', 'all', 'and', 'not'].includes(clause['$type'] as string)) {
      collectQueryGroupRefs(clause, refs)
    }
  }
}

function findDanglingRefs(policy: AnyObject, groupIds: Set<string>): ValidationError[] {
  const errors: ValidationError[] = []
  const rules = policy['rules'] as AnyObject[] | undefined
  const groups = policy['groups'] as AnyObject[] | undefined

  if (Array.isArray(rules)) {
    for (const rule of rules) {
      const ruleName = (rule['name'] as string | undefined) ?? (rule['id'] as string)
      const includeGroups = rule['includeGroups'] as string[] | undefined
      const excludeGroups = rule['excludeGroups'] as string[] | undefined

      for (const ref of includeGroups ?? []) {
        if (!groupIds.has(ref)) {
          errors.push({ severity: 'error', message: `Rule "${ruleName}" includeGroups references unknown group ${ref}`, path: 'rules' })
        }
      }
      for (const ref of excludeGroups ?? []) {
        if (!groupIds.has(ref)) {
          errors.push({ severity: 'error', message: `Rule "${ruleName}" excludeGroups references unknown group ${ref}`, path: 'rules' })
        }
      }
    }
  }

  if (Array.isArray(groups)) {
    for (const group of groups) {
      const groupName = (group['name'] as string | undefined) ?? (group['id'] as string)
      const query = group['query'] as AnyObject | undefined
      if (!query) continue
      const refs = new Set<string>()
      collectQueryGroupRefs(query, refs)
      for (const ref of refs) {
        if (!groupIds.has(ref)) {
          errors.push({ severity: 'error', message: `Group "${groupName}" query references unknown group ${ref}`, path: 'groups' })
        }
      }
    }
  }

  return errors
}

export function validatePolicy(policy: unknown): ValidationError[] {
  const errors: ValidationError[] = []

  const valid = validateSchema(policy)
  if (!valid && validateSchema.errors) {
    for (const err of validateSchema.errors) {
      const path = err.instancePath || err.schemaPath
      const field = path.split('/').filter(Boolean).pop() ?? 'policy'
      errors.push({
        severity: 'error',
        message: `Schema error at ${path || 'root'}: ${err.message} (${field})`,
        path: path || undefined,
      })
    }
  }

  if (typeof policy !== 'object' || policy === null) return errors

  const p = policy as AnyObject
  const groupIds = collectGroupIds(p)

  errors.push(...findDuplicateIds(p))
  errors.push(...findDanglingRefs(p, groupIds))

  return errors
}
