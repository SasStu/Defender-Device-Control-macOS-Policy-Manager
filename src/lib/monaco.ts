// Monaco is bundled from npm instead of fetched from the jsDelivr CDN at runtime,
// so the page only runs code served from our own origin (see the CSP in
// public/staticwebapp.config.json). Imported only by the lazily loaded JsonEditor.
//
// Lean build: the editor core plus every editor feature (same set as
// monaco-editor's editor.main) but only the JSON language, instead of all
// ~80 languages and the TypeScript/CSS/HTML workers.
import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import 'monaco-editor/editor/browser/coreCommands'
import 'monaco-editor/editor/common/standaloneStrings'
import 'monaco-editor/editor/contrib/caretOperations/browser/caretOperations'
import 'monaco-editor/editor/contrib/dropOrPasteInto/browser/copyPasteContribution'
import 'monaco-editor/editor/contrib/gotoError/browser/markerSelectionStatus'
import 'monaco-editor/editor/contrib/gotoSymbol/browser/goToCommands'
import 'monaco-editor/editor/contrib/semanticTokens/browser/documentSemanticTokens'
import 'monaco-editor/editor/contrib/structuralDiff/common/structuralDiff.contribution'
import 'monaco-editor/editor/contrib/suggest/browser/suggestController'
import { jsonDefaults } from 'monaco-editor/languages/features/json/register'
import { loader } from '@monaco-editor/react'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/languages/features/json/json.worker?worker'
import SCHEMA from './deviceControlPolicySchema.json'

self.MonacoEnvironment = {
  getWorker: (_workerId: string, label: string) =>
    label === 'json' ? new JsonWorker() : new EditorWorker(),
}

// Since Monaco 0.55 the JSON API is a top-level module (was monaco.languages.json).
jsonDefaults.setDiagnosticsOptions({
  validate: true,
  schemaRequest: 'ignore',
  schemas: [{
    uri: 'policy-schema://main',
    fileMatch: ['*'],
    schema: SCHEMA as object,
  }],
})

loader.config({ monaco })
