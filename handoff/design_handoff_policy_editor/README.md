# Handoff: Defender macOS Device Control — Policy Editor UI

## Overview

This package documents the **editor interface** for a Microsoft Defender for Endpoint
device-control policy authoring tool on macOS. The product lets a security/IT admin build
the policy JSON document that controls how macOS treats USB/removable media, Apple devices,
Bluetooth, and portable devices — then validates it and exports it as an Apple
`.mobileconfig` configuration profile (`com.microsoft.wdav`).

The design is **code-first**: the JSON source is the primary surface, with form panels
(Groups, Rules, Settings) as helpers that read and write the same in-memory policy object.
A live validation layer (schema + semantic checks) runs on every change.

> **This is a UI handoff for an existing codebase.** The business logic already exists in
> the target repo (`Defender-Device-Control-macOS-Policy-Manager`). The HTML files in this
> bundle are a **design reference** — a working prototype of the intended look and behavior.
> Your task is to **recreate this UI inside the existing React + Vite + TypeScript + Tailwind
> app**, wiring it to the lib functions that are already implemented. Do **not** ship the
> prototype's plain-JS reimplementation of the engine — use the repo's real TypeScript lib.

---

## About the Design Files

The prototype is built in React 18 via in-browser Babel (no build step), split into plain
`.jsx` files plus a `lib.js` that **re-implements** the repo's engine in plain JS purely so
the prototype runs standalone. **Ignore `lib.js` for logic** — it exists only to make the
mock interactive. The repo already has the real, typed versions:

| Prototype (`lib.js`) | Real repo file (use this) |
|---|---|
| `createNewPolicy()` | `src/lib/createNewPolicy.ts` |
| `validatePolicy()` | `src/lib/validatePolicy.ts` (AJV + semantic checks) |
| `parseMobileconfig()` | `src/lib/parseMobileconfig.ts` |
| `buildMobileconfig()` | `src/lib/buildMobileconfig.ts` |
| `regenerateUUID()` | `src/lib/regenerateUUID.ts` |
| type metadata / enums | `src/lib/types.ts` + `src/lib/deviceControlPolicySchema.json` |

The prototype's `validatePolicy` returns `{severity, message, scope, refId}` objects so the UI
can render inline flags and a validation panel. If the repo's `validatePolicy` returns a
different shape, either adapt the UI to it or add a thin adapter that maps repo errors to
`{severity, message, scope?, refId?}`. The `scope` (`'groups'|'rules'|'settings'`) and `refId`
(the group/rule UUID) are what power **click-to-jump** and **inline error badges** — preserve
that capability however the real validator is shaped.

---

## Fidelity

**High-fidelity.** Final colors, typography, spacing, and interactions. Recreate pixel-faithfully
using the codebase's existing component/styling patterns (Tailwind). The visual language is
deliberately aligned to the sibling **"Policy Guard"** tool (light slate UI, amber accent) so
the two products feel like one suite — match it.

---

## Tech context (target repo)

- **React + Vite + TypeScript**, Tailwind (`@import "tailwindcss"` in `src/index.css`).
- **Monaco editor** is already a dependency — use it for the JSON Source view in production
  (the prototype hand-rolls a textarea+highlight overlay only because Monaco is heavy to load
  standalone). Configure Monaco with `language: 'json'`, the policy JSON schema attached for
  in-editor squiggles, a light theme, and 2-space tabs.
- `App.tsx` is currently a placeholder; this design fills it in.

---

## Information architecture

Single-window, three-row grid: **titlebar (48px) / body / status bar (30px)**.
Body is a two-column grid: **left rail (264px) / main**.
On the JSON Source view, main splits again into **editor / inspector (384px)**.

```
┌────────────────────────────────────────────────────────────┐
│ Titlebar: brand · doc title ·············· Test Import Export │ 48px
├──────────┬─────────────────────────────────────────────────┤
│  Rail    │  Main (per-section)                              │
│  264px   │  ┌──────────────────────────┬─────────────────┐ │
│  - nav   │  │  editor / list / form    │  inspector      │ │
│  - outline│ │                          │  (Source only)  │ │
│          │  └──────────────────────────┴─────────────────┘ │
├──────────┴─────────────────────────────────────────────────┤
│ Status: 0 errors · 1 warning · 6 groups·4 rules ···· macOS   │ 30px
└────────────────────────────────────────────────────────────┘
```

The rail shows six sections (badged with counts / error counts) and an **Outline** tree
(every group and rule, click-to-open, red dot on items with errors).

---

## Screens / Views

### 0. Welcome / empty state (`Welcome`)
- **Purpose:** entry point when no policy is loaded.
- **Layout:** centered column, max-width 620px. 60px amber rounded-square shield mark, H1
  (26px/700), subhead paragraph (slate-500), then a 2×2 grid of action cards.
- **Cards (`.wcard`):** Start from blank · Open sample policy · Import .mobileconfig · Paste JSON.
  White, 1px border, soft shadow, amber icon chip (34px, amber-50 bg). Hover: amber border,
  −2px translateY, elevated shadow.

### 1. JSON Source (`JsonEditor` + `SourceHelper`) — primary
- **Purpose:** edit the raw policy JSON; the canonical surface.
- **Editor:** toolbar (braces icon, "policy · JSON source", Format + Copy buttons), then a
  scrollable code area with a **left gutter** (46px, slate-100 bg, slate-400 numbers; error
  lines turn red/600-weight), and a status footer (green "Valid JSON · schema OK · N lines",
  or red parse-error with line number, or amber "N policy errors — see Validation").
- **Two-way sync:** typing valid JSON updates the policy object live; form edits in other
  sections regenerate the JSON text. Invalid JSON shows a parse error but does **not** wipe
  the last good policy.
- **Inspector (right, 384px):** "Live Validation" header, then either an all-clear state, or
  grouped error/warning lists (`ValItem`, click to jump), plus a "Quick reference" key/value
  block (schema, payload type, operators, enforcement kinds).
- **JSON token colors:** keys `#b45309` (amber-700), strings `#15803d` (green-700), numbers
  `#0369a1` (sky-700), booleans `#0284c7` (sky-600), null/punctuation slate-500.

### 2. Device Groups (`GroupsView` + `QueryBuilder`)
- **Purpose:** author reusable device matchers (`groups[]`). Each group = `{$type:'device',
  id, name, query}`.
- **List:** one expandable card per group (`.entity`). Collapsed header shows a group glyph,
  name, and meta (`shortId · N rules · ALL·M COND`) plus inline error/warning flags. Click to
  expand inline editor.
- **Expanded editor:** Group name input; then the **Query builder**; then "Regenerate UUID"
  (calls `regenerateUUID` — rewrites the id and all references) and "Delete" (disabled while
  the group is referenced by any rule).

#### Query builder (the hard component) — `QueryBuilder` / `QueryNode`
- Renders the recursive `Query` tree. Node types: binary `all`/`any`/`and`/`or` (have
  `clauses[]`) and `not` (wraps one `query`).
- **Binary node (`.qb-group`):** header with an **ALL / ANY segmented toggle** (`all`↔`any`;
  note the schema also allows `and`/`or` aliases — treat `and`=`all`, `or`=`any` for the
  toggle), a connective label ("of these must match (AND)"), and a remove button (hidden on
  the root). Children render with "and"/"or" connectors between them. Footer has three dashed
  add-buttons: **condition**, **nested group**, **NOT group**. Nesting tints the background
  progressively (`depth0` slate-50 → `depth1` slate-100 → `depth2` #e9eef4).
- **NOT node (`.qb-group.not`):** red-tinted, "NOT" badge + "none of the following may match",
  wraps a single child query.
- **Clause row (`.qb-clause`):** `[type select][is][value editor][×]`. Type select lists the
  clause kinds (amber-700 text). The value editor switches on clause type:
  - `primaryId` → enum select (apple_devices / removable_media_devices / bluetooth_devices /
    portable_devices). Shows a small device-family icon.
  - `vendorId` / `productId` → 4-char hex input, validated against `^[a-fA-F0-9]{4}$` (red
    border when invalid).
  - `serialNumber` → text. `encryption` → enum (apfs). `groupId` → select of **other** groups
    (reference; never self).
  - extension clauses (`mediaSerialNumber`, `mediaProductName`, `mediaApplicationId`) labeled
    "(ext)".

### 3. Enforcement Rules (`RulesView` + `RuleBody` + `EntryEditor`)
- **Purpose:** author ordered `rules[]`. Each rule = `{id, name, includeGroups[],
  excludeGroups[], entries[]}`. **Order matters — first matching entry wins.**
- **List:** numbered expandable cards. Collapsed header shows order-number chip on the glyph,
  name, entry count, colored enforcement dots, include/exclude counts, inline flags, and
  **up/down reorder arrows** (reordering mutates `rules[]` order).
- **Expanded (`RuleBody`):** Rule name; a plain-language **summary line** ("Applies to devices
  in X, except Y."); **Targeting** (two `GroupRefPicker`s — include groups, exclude groups —
  rendered as chips with an add-popover listing available groups); then **Enforcement entries**.
- **Entry editor (`EntryEditor`):** one card per entry:
  - **Category select** (`removableMedia` / `appleDevice` / `portableDevice` / `bluetoothDevice`
    / `generic`) with a matching device icon and a short descriptor.
  - **Enforcement segmented control:** Allow / Deny / Audit+Allow / Audit+Deny — colored
    (green / red / sky / sky).
  - **Options** chips (per enforcement): `allow`→`disable_audit_allow`; `deny`→
    `disable_audit_deny`; `auditAllow`→`send_event` (≥1 required); `auditDeny`→`send_event`,
    `show_notification` (≥1 required).
  - **Access-type checkboxes**, gated by category (see Data section). Switching category
    prunes access types no longer valid.

### 4. Settings (`SettingsView`)
- **Purpose:** edit `settings`. Three blocks:
  - **Global default enforcement** — Allow/Deny segmented (`settings.global.defaultEnforcement`).
  - **Device-family enforcement** — a row per family with a toggle
    (`settings.features.<key>.disable`, inverted: toggle ON = `disable:false`). Families:
    appleDevice, removableMedia, bluetoothDevice, portableDevice, genericDevice.
  - **User experience** — `settings.ux.navigationTarget` URL input.

### 5. Test a Device — simulator (`SimulatorView`)
- **Purpose:** make the policy's logic legible. Enter a hypothetical device (family, vendor/
  product hex, serial, encryption) + an attempted access type, and see **ALLOWED / BLOCKED**
  with a trace (matched groups, matched rule, enforcement). Implements the same evaluation the
  endpoint does: match groups → find first rule whose include matches and exclude doesn't →
  first entry covering that access type wins → else global default.
  This view is exploratory; confirm with stakeholders before building, or replace with their
  preferred mental-model UI.

### 6. Validation (`ValidationView`)
- **Purpose:** full-page list of all errors then warnings, grouped, each click-to-jump. Shows
  an all-clear "Policy is valid" state with a green shield when empty. The status bar's
  error/warning counts and the rail's Validation badge mirror this.

### Modals
- **Export (`ExportModal`):** wrapper metadata fields (display name, organization, payload
  identifier, scope) + a **dark code preview** of the generated `.mobileconfig` XML; footer
  shows validation status and gates a clean export. Buttons: Copy XML, Download profile
  (`buildMobileconfig`). ⌘/Ctrl+S opens this.
- **Import (`ImportModal`):** drag-and-drop / file-picker dropzone; parses via
  `parseMobileconfig`; shows parse errors inline; replaces the current policy on success
  while preserving wrapper metadata for re-export.

---

## Interactions & Behavior

- **Two-way JSON ↔ form sync** (see JSON Source). The policy object is the single source of
  truth; both the editor text and the form views derive from it.
- **Live validation** on every policy change; inline flags on group/rule cards, rail dots,
  status-bar counts, and the full panel all read the same error array.
- **Click-to-jump:** clicking a validation item sets the active section + selected entity by
  `scope`/`refId`.
- **Rule reordering** via up/down arrows (first-match semantics make order meaningful).
- **Regenerate UUID** updates the id and every reference (rule include/exclude, `groupId`
  clauses) atomically.
- **Delete guards:** a group referenced by ≥1 rule can't be deleted until detached.
- **Keyboard:** ⌘/Ctrl+S → Export; Esc closes modals; Tab in the JSON editor inserts 2 spaces.
- **Toasts** (bottom-right) confirm export/import/copy/format.
- No animations beyond a subtle toast slide-in and card hover lifts (transitions ~120–160ms).

## State Management

Single top-level state (in `App`), lifted; suggested shape:
- `policy: Policy | null` — the document (null = Welcome).
- `wrapper: MobileconfigWrapper` — payload metadata for export.
- `jsonText: string`, `parseError: {message, line} | null` — editor mirror.
- `section: 'source'|'groups'|'rules'|'settings'|'simulator'|'validation'`.
- `selectedId: string | null` — open group/rule.
- `dirty: boolean`, `modal: 'export'|'import'|null`, `toasts: []`.
- Derived (memoized): `errors = validatePolicy(policy)`; counts; `flagsFor(scope, refId)`.

In the real app, prefer a single `useReducer` or a small store (Zustand) holding `policy` +
`wrapper`, with selectors for derived validation — Monaco's model can be the JSON mirror.

---

## Data model & enums (from `types.ts` + schema — authoritative)

**Category → allowed access types** (enforce this in the entry editor):
- `removableMedia`: `read`, `write`, `execute`
- `appleDevice`: `download_files_from_device`, `sync_content_to_device`, `backup_device`,
  `update_device`, `download_photos_from_device`
- `portableDevice`: `download_files_from_device`, `send_files_to_device`,
  `download_photos_from_device`, `debug`
- `bluetoothDevice`: `download_files_from_device`, `send_files_to_device`
- `generic`: `generic_read`, `generic_write`, `generic_execute`

**Enforcement → options:** `allow`→`[disable_audit_allow]`; `deny`→`[disable_audit_deny]`;
`auditAllow`→`[send_event]` (≥1 required); `auditDeny`→`[send_event, show_notification]` (≥1
required).

**Query operators:** `all`, `and`, `any`, `or` (have `clauses[]`); `not` (has `query`).
**Clause types:** `primaryId`, `vendorId`, `productId`, `serialNumber`, `encryption`,
`groupId` (+ extension media clauses). `vendorId`/`productId` = 4 hex digits.
**primaryId enum:** `apple_devices`, `removable_media_devices`, `bluetooth_devices`,
`portable_devices`.

Semantic checks the UI surfaces: duplicate UUIDs, dangling group references (in rule
include/exclude and in `groupId` clauses), empty groups/rules, invalid hex, missing required
audit options, rules targeting no groups (warning).

---

## Design Tokens

These mirror the "Policy Guard" sibling tool. Map into `tailwind.config` theme.

**Colors**
| Token | Value | Use |
|---|---|---|
| app bg | `#f8fafc` slate-50 | canvas |
| surface | `#ffffff` | cards, rail, bars, modals |
| hover | `#f1f5f9` slate-100 | row/button hover, gutter |
| active | `#e2e8f0` slate-200 | selected control bg |
| border | `rgba(15,23,42,0.09)` | hairline (~slate-200) |
| border-strong | `rgba(15,23,42,0.16)` | inputs, controls (~slate-300) |
| ink-hi | `#0f172a` slate-900 | headings |
| ink | `#334155` slate-700 | body |
| ink-mid | `#64748b` slate-500 | secondary |
| ink-dim | `#94a3b8` slate-400 | tertiary / gutter |
| **accent** | `#f59e0b` amber-500 | primary buttons, active, accent |
| accent-deep | `#b45309` amber-700 | accent text on light |
| accent-soft | `rgba(245,158,11,0.12)` | tint fills |
| accent-tint | `#fffbeb` amber-50 | selected nav/card bg |
| secondary | `#0284c7` sky-600 | the "other axis" (audit, numbers) |
| allow | `#16a34a` green-600 | + soft `rgba(22,163,74,0.10)` |
| deny | `#dc2626` red-600 | + soft `rgba(220,38,38,0.09)` |
| audit | `#0284c7` sky-600 | + soft `rgba(2,132,199,0.10)` |
| warn | `#ea8a0b` | + soft `rgba(234,138,11,0.12)` |
| code-bg | `#0f172a` slate-900 | dark read-only code blocks |

**Typography:** IBM Plex Sans (UI) + IBM Plex Mono (code, ids, hex, badges). Sizes used:
H1 26/700, content title 17/700, card title 14.5/600, body 13–14, labels 11/700 uppercase
+0.4px tracking, mono code 12.5/1.65, meta 11–12.

**Radii:** sm 6 · base 9 · lg 14 · pills/dots full.
**Shadows:** card `0 1px 2px rgba(15,23,42,.04)`; pop `0 16px 48px -12px rgba(15,23,42,.28), 0 4px 12px rgba(15,23,42,.10)`.
**Layout constants:** titlebar 48 · status 30 · rail 264 · inspector 384.
**Spacing:** content padding 20–22; card padding 13–18; field gap 12–16; control height 32–36.

---

## Assets

- **Fonts:** IBM Plex Sans + IBM Plex Mono (Google Fonts). Already used by Policy Guard.
- **Icons:** a small inline-SVG stroke set (1.8 stroke, 24 viewBox) defined in `ui-core.jsx`
  (`ICONS`). In the real app, swap for the repo's existing icon library (e.g. lucide-react —
  the shapes are lucide-compatible: shield, layers, sliders, braces/code, usb, bluetooth,
  beaker, etc.). No raster assets.

---

## Files in this bundle

- `Policy Editor.html` — entry; loads fonts, React, then the scripts below in order.
- `styles.css` — **the authoritative visual spec** (light/amber, all tokens & component CSS).
- `styles-dark.css` — earlier dark variant, for reference only; not used.
- `ui-core.jsx` — icons + primitives (Btn, Pill, Switch, Check, Field, Segmented, Modal).
- `json-editor.jsx` — JSON Source editor (replace with Monaco in production).
- `query-builder.jsx` — recursive query builder (most important component).
- `editors.jsx` — Groups list/editor + Rules/Entries editor + GroupRefPicker.
- `panels.jsx` — Settings, Validation, Simulator.
- `iox.jsx` — Import/Export modals + Welcome.
- `app.jsx` — shell, routing, state, two-way sync, status bar.
- `lib.js` — **prototype-only** engine reimplementation; ignore for logic, use the repo's
  `src/lib/*.ts` instead (mapping table above).

## Suggested build order
1. Shell (titlebar / rail / status / routing) + wire to repo `createNewPolicy`/`validatePolicy`.
2. JSON Source with **Monaco** + the validation inspector (two-way sync).
3. Groups list + **Query builder** (hardest; budget the most time).
4. Rules + Entries editor.
5. Settings, Validation panel, Import/Export modals.
6. Simulator (confirm desired first).
