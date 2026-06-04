import type { Policy, MobileconfigWrapper } from './types'

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function buildMobileconfig(policy: Policy, wrapper: MobileconfigWrapper): string {
  const policyJson = JSON.stringify(policy, null, 2)
  const innerUUID = crypto.randomUUID()

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>PayloadContent</key>
\t<array>
\t\t<dict>
\t\t\t<key>PayloadType</key>
\t\t\t<string>${escapeXml(wrapper.payloadType || 'com.microsoft.wdav')}</string>
\t\t\t<key>PayloadUUID</key>
\t\t\t<string>${innerUUID}</string>
\t\t\t<key>PayloadIdentifier</key>
\t\t\t<string>${escapeXml(wrapper.payloadIdentifier)}</string>
\t\t\t<key>PayloadVersion</key>
\t\t\t<integer>${wrapper.payloadVersion}</integer>
\t\t\t<key>deviceControl</key>
\t\t\t<dict>
\t\t\t\t<key>policy</key>
\t\t\t\t<string>${escapeXml(policyJson)}</string>
\t\t\t</dict>
\t\t</dict>
\t</array>
\t<key>PayloadDisplayName</key>
\t<string>${escapeXml(wrapper.payloadDisplayName)}</string>
\t<key>PayloadOrganization</key>
\t<string>${escapeXml(wrapper.payloadOrganization)}</string>
\t<key>PayloadType</key>
\t<string>Configuration</string>
\t<key>PayloadUUID</key>
\t<string>${escapeXml(wrapper.payloadUUID)}</string>
\t<key>PayloadIdentifier</key>
\t<string>${escapeXml(wrapper.payloadIdentifier)}</string>
\t<key>PayloadScope</key>
\t<string>${escapeXml(wrapper.payloadScope)}</string>
\t<key>PayloadVersion</key>
\t<integer>${wrapper.payloadVersion}</integer>
\t<key>PayloadRemovalDisallowed</key>
\t<${wrapper.payloadRemovable ? 'false' : 'true'}/>
</dict>
</plist>`
}
