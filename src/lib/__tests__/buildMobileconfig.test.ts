import { describe, it, expect } from 'vitest'
import { buildMobileconfig } from '../buildMobileconfig'
import { parseMobileconfig } from '../parseMobileconfig'
import type { Policy, MobileconfigWrapper } from '../types'

const POLICY: Policy = {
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
      entries: [{ $type: 'removableMedia', enforcement: { $type: 'deny' }, access: ['read', 'write', 'execute'] }],
    },
  ],
  settings: { global: { defaultEnforcement: 'deny' } },
}

const WRAPPER: MobileconfigWrapper = {
  payloadDisplayName: 'Microsoft Defender Device Control',
  payloadOrganization: 'Contoso',
  payloadUUID: 'D9B4C1E2-3F5A-4B6D-8E7F-1A2B3C4D5E6F',
  payloadIdentifier: 'com.contoso.mwdav.devicecontrol',
  payloadScope: 'System',
  payloadRemovable: false,
  payloadVersion: 1,
  payloadType: 'com.microsoft.wdav',
  payloadDescription: '',
}

describe('buildMobileconfig', () => {
  it('produces a string that parseMobileconfig can round-trip back to the same policy', () => {
    const xml = buildMobileconfig(POLICY, WRAPPER)
    const { policy } = parseMobileconfig(xml)
    expect(policy).toEqual(POLICY)
  })

  it('preserves wrapper metadata through the round-trip', () => {
    const xml = buildMobileconfig(POLICY, WRAPPER)
    const { wrapper } = parseMobileconfig(xml)
    expect(wrapper.payloadDisplayName).toBe(WRAPPER.payloadDisplayName)
    expect(wrapper.payloadOrganization).toBe(WRAPPER.payloadOrganization)
    expect(wrapper.payloadUUID).toBe(WRAPPER.payloadUUID)
    expect(wrapper.payloadScope).toBe(WRAPPER.payloadScope)
    expect(wrapper.payloadRemovable).toBe(WRAPPER.payloadRemovable)
  })

  it('embeds policy JSON that contains XML special characters without corrupting it', () => {
    const policyWithSpecialChars: Policy = {
      ...POLICY,
      rules: [{ ...POLICY.rules[0], name: 'Rule with <special> & "chars"' }],
    }
    const xml = buildMobileconfig(policyWithSpecialChars, WRAPPER)
    const { policy } = parseMobileconfig(xml)
    expect(policy.rules[0].name).toBe('Rule with <special> & "chars"')
  })

  it('produces valid XML with a plist doctype', () => {
    const xml = buildMobileconfig(POLICY, WRAPPER)
    expect(xml).toContain('<?xml version="1.0"')
    expect(xml).toContain('<!DOCTYPE plist')
    expect(xml).toContain('<plist version="1.0">')
  })
})
