# Domain Context

## Glossary

**Policy**
The JSON document that defines device control behavior for Microsoft Defender for Endpoint on macOS. Validated against Microsoft's `device_control_policy_schema.json`. Contains three top-level sections: `groups`, `rules`, and `settings`. This is the primary unit of work in the application.

**Mobileconfig**
An Apple `.mobileconfig` plist XML file used to distribute MDM configuration profiles (e.g. via Jamf or Intune). The Policy is embedded as a JSON string inside the XML under `<key>policy</key>`. The mobileconfig is the transport format — the application parses it on upload and re-wraps it on download. The XML wrapper metadata (PayloadUUID, PayloadOrganization, PayloadIdentifier, etc.) is preserved unchanged from the uploaded file, or auto-generated when creating a new Policy from scratch.

**Group** (a.k.a. DeviceGroup)
A named, UUID-identified set of devices defined by a recursive Query. Groups are declared in the `groups` array of the Policy and referenced by UUID in Rules and in other Groups via `groupId` clauses.

**Query**
The recursive matching logic inside a Group. A Query is either a binary node (`all`/`any`/`or`/`and`) combining Clauses or nested Queries, or a unary node (`not`) negating a sub-Query.

**Clause**
A leaf condition in a Query. Matches a device attribute: `primaryId` (device family), `vendorId`, `productId`, `serialNumber`, `encryption`, or `groupId` (membership in another Group).

**Rule**
An enforcement definition that applies to devices matching referenced Groups. A Rule has `includeGroups` (device must match all — logical AND), `excludeGroups` (device must not match any — logical OR override), and an ordered list of Entries. The first matching Entry determines the action.

**Entry**
A single enforcement action within a Rule. Typed by device category (`appleDevice`, `removableMedia`, `bluetoothDevice`, `portableDevice`, `generic`). Each Entry specifies an Enforcement and a list of Access types specific to that category.

**Enforcement**
The action taken when an Entry matches: `allow`, `deny`, `auditAllow`, or `auditDeny`. Allow/deny variants accept options to suppress audit logging. Audit variants require options (`send_event`, `show_notification`).

**Settings**
Global policy configuration stored in the `settings` section of the Policy. Includes `global.defaultEnforcement` (fallback when no Rule matches), per-feature `disable` flags (`appleDevice`, `removableMedia`, `bluetoothDevice`, `portableDevice`, `genericDevice`), and `ux.navigationTarget` (URL shown in endpoint notifications).

**UUID Reference**
A UUID string that appears as an `id` field (declaration) on a Group, Rule, or Entry, and may also appear in `includeGroups`, `excludeGroups`, or `groupId` clauses (references). The application tracks the full UUID graph to detect dangling references (a reference with no matching declaration) and duplicate declarations.

**Semantic Validation**
Validation beyond JSON schema correctness. The application performs two semantic checks: (1) dangling UUID references — a Rule or Group references a UUID not declared in any Group; (2) duplicate UUIDs — the same UUID is declared more than once across Groups, Rules, or Entries.
