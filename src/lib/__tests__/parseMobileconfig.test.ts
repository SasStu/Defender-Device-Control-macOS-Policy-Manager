import { describe, it, expect } from 'vitest'
import { parseMobileconfig } from '../parseMobileconfig'

const MINIMAL_POLICY = {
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

function wrapInMobileconfig(policyJson: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key>
      <string>com.microsoft.wdav</string>
      <key>PayloadUUID</key>
      <string>C4E6A782-0C8D-44AB-A025-EB893987A295</string>
      <key>PayloadIdentifier</key>
      <string>com.microsoft.wdav.devicecontrol</string>
      <key>policy</key>
      <string>${policyJson.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</string>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>Microsoft Defender Device Control</string>
  <key>PayloadOrganization</key>
  <string>Contoso</string>
  <key>PayloadUUID</key>
  <string>D9B4C1E2-3F5A-4B6D-8E7F-1A2B3C4D5E6F</string>
  <key>PayloadIdentifier</key>
  <string>com.contoso.mwdav.devicecontrol</string>
  <key>PayloadScope</key>
  <string>System</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
  <key>PayloadRemovable</key>
  <false/>
</dict>
</plist>`
}

describe('parseMobileconfig', () => {
  it('extracts the policy JSON from a mobileconfig XML', () => {
    const xml = wrapInMobileconfig(JSON.stringify(MINIMAL_POLICY))
    const result = parseMobileconfig(xml)
    expect(result.policy).toEqual(MINIMAL_POLICY)
  })

  it('extracts wrapper metadata from the outer payload', () => {
    const xml = wrapInMobileconfig(JSON.stringify(MINIMAL_POLICY))
    const result = parseMobileconfig(xml)
    expect(result.wrapper.payloadDisplayName).toBe('Microsoft Defender Device Control')
    expect(result.wrapper.payloadOrganization).toBe('Contoso')
    expect(result.wrapper.payloadUUID).toBe('D9B4C1E2-3F5A-4B6D-8E7F-1A2B3C4D5E6F')
    expect(result.wrapper.payloadScope).toBe('System')
    expect(result.wrapper.payloadRemovable).toBe(false)
  })

  it('throws when the XML contains no policy key', () => {
    const xml = `<?xml version="1.0"?><plist version="1.0"><dict></dict></plist>`
    expect(() => parseMobileconfig(xml)).toThrow('No policy key found')
  })

  it('throws when the policy string is not valid JSON', () => {
    const xml = wrapInMobileconfig('not-json{{{')
    expect(() => parseMobileconfig(xml)).toThrow('Policy is not valid JSON')
  })
})
