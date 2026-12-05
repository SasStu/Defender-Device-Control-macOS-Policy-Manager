# Defender Device Control macOS Policy Manager

A browser-based editor for authoring and exporting **Microsoft Defender for Endpoint** device control policies on macOS. Policies are packaged as Apple `.mobileconfig` profiles ready for deployment via Jamf, Intune, or any MDM.

---

## Features

- **Monaco JSON editor** — full syntax highlighting, IntelliSense, and error markers
- **Visual form views** — edit Groups, Rules, and Entries without touching JSON; groups that no rule uses are flagged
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
| Editor | Monaco (`@monaco-editor/react`), bundled from npm and lazy-loaded |
| Styling | Tailwind CSS v4 + custom design system, IBM Plex via `@fontsource` |
| Validation | Hand-written semantic validator (`src/lib/validatePolicy.ts`) |
| Tests | Vitest 5 + jsdom |

---

## Getting Started

```bash
npm ci             # install exactly what package-lock.json pins
npm run dev        # dev server at http://localhost:5173
npm test           # unit tests in watch mode (npm run test:run for a single run)
npm run build      # production build -> dist/
```

Node 22.12+ required (Vitest 5).

> **Windows:** start the terminal in the repo path with an uppercase drive letter (`D:\Repos\...`). A lowercase one (`d:\`) makes Vitest load itself twice, and every test fails with `Cannot read properties of undefined (reading 'config')`.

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
    groupUsage.ts          # which groups take effect via rules
    monaco.ts              # bundled Monaco setup (JSON only) + policy schema
    buildMobileconfig.ts   # policy -> .mobileconfig XML
    parseMobileconfig.ts   # .mobileconfig XML -> policy
    createNewPolicy.ts     # blank policy factory
    regenerateUUID.ts      # UUID regeneration utility
    constants.ts           # entry categories, enforcement types, access lists
    sampleData.ts          # sample policy for quick-start
public/
  staticwebapp.config.json # Azure Static Web Apps: SPA routing + security headers
  .htaccess                # Apache/Strato: SPA routing + the same security headers
.github/
  workflows/azure-static-web-apps-*.yml  # CI/CD pipeline
  dependabot.yml           # weekly npm + GitHub Actions updates
```

---

## Deployment

### Azure Static Web Apps (CI/CD)

The workflow in `.github/workflows/` runs on every push to `main` and on pull requests:

```text
npm ci → npm run test:run → npm audit --omit=dev --audit-level=high → npm run build → upload dist/
```

The upload uses `skip_app_build: true` with `app_location: dist`, so Azure deploys exactly what CI built and tested. Pull requests get a preview URL that is removed when the PR closes. `node_modules/` and `dist/` are not committed.

To connect a new Static Web App, create it in the [Azure Portal](https://portal.azure.com) and link the repo. Azure adds a deployment-token secret and its own workflow file. Keep the build steps from the existing workflow and update the secret name.

Routing and security headers (CSP allowing only the site itself, HSTS, `nosniff`, `X-Frame-Options`, and others) are set in `public/staticwebapp.config.json`.

### Strato Shared Hosting (manual)

1. Build: `npm ci && npm run build`
2. Upload the contents of `dist/` (including `.htaccess`) to your Strato web root via FTP.

`public/.htaccess` is copied into `dist/` by the build. It sends deep links to `index.html` and sets the same security headers as the Azure config. Keep the two in sync when changing headers.

---

## Architecture Notes

- **Stateless SPA.** No backend. All logic runs in the browser.
- **Monaco as source of truth.** All form views read and write through the Monaco editor's JSON. The JSON is never out of sync with the form state.
- **No external API calls or third-party assets.** Fonts and Monaco are served from the app's own origin, and the CSP blocks everything else. The app works fully offline once loaded.
- **`.mobileconfig` format.** The policy JSON is stored as a string value inside a plist XML payload, nested under `PayloadContent > dict > deviceControl > policy`. See `src/lib/buildMobileconfig.ts` for the exact structure.

---

## Domain Glossary

See [CONTEXT.md](CONTEXT.md) for definitions of Policy, Group, Rule, Entry, Query, Enforcement, and other domain terms.
