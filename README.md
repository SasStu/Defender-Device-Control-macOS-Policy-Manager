# Defender Device Control macOS Policy Manager

A browser-based editor for authoring and exporting **Microsoft Defender for Endpoint** device control policies on macOS. Policies are packaged as Apple `.mobileconfig` profiles ready for deployment via Jamf, Intune, or any MDM.

---

## Features

- **Monaco JSON editor** — full syntax highlighting, IntelliSense, and error markers
- **Visual form views** — edit Groups, Rules, and Entries without touching JSON
- **Recursive query builder** — compose `all`/`any`/`not` device-matching logic visually
- **Live validation** — semantic checks beyond JSON schema (duplicate UUIDs, dangling references, invalid access types)
- **Policy simulator** — test whether a given device matches your policy before deploying
- **Import** — parse an existing `.mobileconfig` file and load the embedded policy
- **Export** — wrap the policy back into a standards-compliant `.mobileconfig` profile
- **Dark mode** — toggleable light/dark theme

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | React 18 + TypeScript |
| Build | Vite 6 |
| Editor | Monaco (`@monaco-editor/react`) |
| Styling | Tailwind CSS v4 + custom design system |
| Validation | Hand-written semantic validator (`src/lib/validatePolicy.ts`) |
| Tests | Vitest + jsdom |

---

## Getting Started

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run test       # run unit tests
npm run build      # production build -> dist/
```

Node 18+ required.

---

## Project Structure

```text
src/
  App.tsx                  # application shell; holds all state
  components/
    Welcome.tsx            # start screen (new policy / import / paste JSON)
    JsonEditor.tsx         # Monaco wrapper
    GroupsView.tsx         # visual group editor
    RulesView.tsx          # visual rule + entry editor
    QueryBuilder.tsx       # recursive query composition UI
    SettingsView.tsx       # policy-level settings
    ValidationView.tsx     # validation results panel
    SimulatorView.tsx      # policy evaluation tester
    ImportModal.tsx        # .mobileconfig import dialog
    ExportModal.tsx        # .mobileconfig export dialog
    SourceHelper.tsx       # error navigation sidebar
    primitives.tsx         # shared UI primitives (Button, Switch, etc.)
    icons.tsx              # icon set
  lib/
    types.ts               # domain types (Policy, Rule, Group, Entry, …)
    validatePolicy.ts      # semantic validation
    buildMobileconfig.ts   # policy -> .mobileconfig XML
    parseMobileconfig.ts   # .mobileconfig XML -> policy
    createNewPolicy.ts     # blank policy factory
    regenerateUUID.ts      # UUID regeneration utility
    constants.ts           # entry categories, enforcement types, access lists
    sampleData.ts          # sample policy for quick-start
public/
  staticwebapp.config.json # Azure Static Web Apps SPA routing config
.github/workflows/
  azure-static-web-apps.yml  # CI/CD pipeline
```

---

## Deployment

### Azure Static Web Apps (CI/CD)

1. Push this repo to GitHub.
2. In the [Azure Portal](https://portal.azure.com), create a **Static Web App** and connect it to the GitHub repo.
   - App location: `/`
   - Output location: `dist`
3. Azure commits the GitHub Actions workflow and adds the deployment secret automatically.
4. Every push to `main` builds and deploys; pull requests get a staging preview URL.

### Strato Shared Hosting (manual)

1. Build: `npm run build`
2. Upload the contents of `dist/` (including `.htaccess`) to your Strato web root via FTP.

The `.htaccess` in `dist/` contains Apache rewrite rules so deep links resolve correctly:

```apache
RewriteEngine On
RewriteBase /
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]
```

---

## Architecture Notes

- **Stateless SPA.** No backend. All logic runs in the browser.
- **Monaco as source of truth.** All form views read and write through the Monaco editor's JSON. The JSON is never out of sync with the form state.
- **No external API calls.** The app works fully offline once loaded.
- **`.mobileconfig` format.** The policy JSON is stored as a string value inside a plist XML payload, nested under `PayloadContent > dict > deviceControl > policy`. See `src/lib/buildMobileconfig.ts` for the exact structure.

---

## Domain Glossary

See [CONTEXT.md](CONTEXT.md) for definitions of Policy, Group, Rule, Entry, Query, Enforcement, and other domain terms.
