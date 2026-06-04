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


export function parseMobileconfig(xml: string): ParseResult {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const parseError = doc.querySelector('parsererror')
  if (parseError) throw new Error(`Invalid XML: ${parseError.textContent}`)

  const rootDict = doc.querySelector('plist > dict')
  if (!rootDict) throw new Error('No policy key found in mobileconfig')

  const outerMap = plistDictToMap(rootDict)

  // Extract wrapper metadata from outer dict
  // PayloadRemovalDisallowed=true means NOT removable; PayloadRemovable=true means IS removable
  const removalDisallowed = outerMap.get('PayloadRemovalDisallowed')
  const removableLegacy = outerMap.get('PayloadRemovable')
  let payloadRemovable: boolean
  if (removalDisallowed) {
    payloadRemovable = removalDisallowed.tagName === 'false'
  } else {
    payloadRemovable = removableLegacy?.tagName === 'true'
  }

  const wrapper: MobileconfigWrapper = {
    payloadDisplayName: (outerMap.get('PayloadDisplayName')?.textContent ?? ''),
    payloadOrganization: (outerMap.get('PayloadOrganization')?.textContent ?? ''),
    payloadUUID: (outerMap.get('PayloadUUID')?.textContent ?? ''),
    payloadIdentifier: (outerMap.get('PayloadIdentifier')?.textContent ?? ''),
    payloadScope: (outerMap.get('PayloadScope')?.textContent ?? 'System'),
    payloadRemovable,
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

    // Prefer deviceControl > policy (standard Defender format), fall back to top-level policy
    let policyEl: Element | undefined
    const deviceControlEl = innerMap.get('deviceControl')
    if (deviceControlEl && deviceControlEl.tagName === 'dict') {
      policyEl = plistDictToMap(deviceControlEl).get('policy')
    }
    if (!policyEl) policyEl = innerMap.get('policy')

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
