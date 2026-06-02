import type { Policy, MobileconfigWrapper } from './types'

export interface ParseResult {
  policy: Policy
  wrapper: MobileconfigWrapper
}

function plistDictToMap(dict: Element): Map<string, Element> {
  const map = new Map<string, Element>()
  const children = Array.from(dict.children)
  for (let i = 0; i < children.length - 1; i++) {
    if (children[i].tagName === 'key') {
      const key = children[i].textContent ?? ''
      const value = children[i + 1]
      if (value) map.set(key, value)
      i++
    }
  }
  return map
}

function plistValue(el: Element): unknown {
  switch (el.tagName) {
    case 'string': return el.textContent ?? ''
    case 'integer': return parseInt(el.textContent ?? '0', 10)
    case 'real': return parseFloat(el.textContent ?? '0')
    case 'true': return true
    case 'false': return false
    case 'dict': {
      const obj: Record<string, unknown> = {}
      plistDictToMap(el).forEach((v, k) => { obj[k] = plistValue(v) })
      return obj
    }
    case 'array':
      return Array.from(el.children).map(plistValue)
    default:
      return el.textContent ?? ''
  }
}

export function parseMobileconfig(xml: string): ParseResult {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const parseError = doc.querySelector('parsererror')
  if (parseError) throw new Error(`Invalid XML: ${parseError.textContent}`)

  const rootDict = doc.querySelector('plist > dict')
  if (!rootDict) throw new Error('No policy key found in mobileconfig')

  const outerMap = plistDictToMap(rootDict)

  // Extract wrapper metadata from outer dict
  const wrapper: MobileconfigWrapper = {
    payloadDisplayName: (outerMap.get('PayloadDisplayName')?.textContent ?? ''),
    payloadOrganization: (outerMap.get('PayloadOrganization')?.textContent ?? ''),
    payloadUUID: (outerMap.get('PayloadUUID')?.textContent ?? ''),
    payloadIdentifier: (outerMap.get('PayloadIdentifier')?.textContent ?? ''),
    payloadScope: (outerMap.get('PayloadScope')?.textContent ?? 'System'),
    payloadRemovable: outerMap.get('PayloadRemovable')?.tagName === 'true',
    payloadVersion: parseInt(outerMap.get('PayloadVersion')?.textContent ?? '1', 10),
    payloadType: '',
    payloadDescription: '',
  }

  // Find the inner payload dict inside PayloadContent array
  const payloadContentEl = outerMap.get('PayloadContent')
  if (!payloadContentEl) throw new Error('No policy key found in mobileconfig')

  const innerDicts = payloadContentEl.querySelectorAll(':scope > dict')
  let policyString: string | null = null

  for (const innerDict of Array.from(innerDicts)) {
    const innerMap = plistDictToMap(innerDict)
    const policyEl = innerMap.get('policy')
    if (policyEl && policyEl.tagName === 'string') {
      policyString = policyEl.textContent
      const payloadType = innerMap.get('PayloadType')?.textContent ?? ''
      const payloadDesc = innerMap.get('PayloadDescription')?.textContent ?? ''
      wrapper.payloadType = payloadType
      wrapper.payloadDescription = payloadDesc
      break
    }
  }

  if (policyString === null) throw new Error('No policy key found in mobileconfig')

  let policy: Policy
  try {
    policy = JSON.parse(policyString) as Policy
  } catch {
    throw new Error('Policy is not valid JSON')
  }

  return { policy, wrapper }
}
