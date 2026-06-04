import { useCallback, useRef } from 'react'
import MonacoEditor from '@monaco-editor/react'
import type { BeforeMount, OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import { Icon } from './icons'
import { Btn } from './primitives'
import type { ValidationError } from '../lib/types'
import SCHEMA from '../lib/deviceControlPolicySchema.json'

interface JsonEditorProps {
  text: string
  parseError: { message: string; line: number | null } | null
  errors: ValidationError[]
  dark: boolean
  onChange: (txt: string) => void
  onFormat: () => void
  onEditorMount: (ed: editor.IStandaloneCodeEditor) => void
}

const configureMonaco: BeforeMount = (monaco) => {
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    schemaRequest: 'ignore',
    schemas: [{
      uri: 'policy-schema://main',
      fileMatch: ['*'],
      schema: SCHEMA as object,
    }],
  })
}

export function JsonEditor({ text, parseError, errors, dark, onChange, onFormat, onEditorMount }: JsonEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)

  const handleMount: OnMount = useCallback((ed) => {
    editorRef.current = ed
    onEditorMount(ed)
  }, [onEditorMount])

  const handleCopy = () => { navigator.clipboard?.writeText(text) }

  const lineCount = text.split('\n').length
  const policyErrors = errors.filter(e => e.severity === 'error').length
  const isValid = !parseError && policyErrors === 0

  return (
    <div className="json-wrap">
      <div className="json-toolbar">
        <Icon name="braces" style={{ width: 16, height: 16, color: 'var(--ink-mid)' }} />
        <span style={{ fontWeight: 600, color: 'var(--ink-hi)', fontSize: 13 }}>policy</span>
        <span style={{ color: 'var(--ink-dim)', fontSize: 12 }}>· JSON source</span>
        <div style={{ flex: 1 }} />
        <Btn kind="ghost" size="sm" icon="refresh" onClick={onFormat}>Format</Btn>
        <Btn kind="ghost" size="sm" icon="copy" onClick={handleCopy}>Copy</Btn>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <MonacoEditor
          height="100%"
          language="json"
          value={text}
          onChange={val => onChange(val ?? '')}
          beforeMount={configureMonaco}
          onMount={handleMount}
          theme={dark ? 'vs-dark' : 'vs'}
          options={{
            tabSize: 2,
            insertSpaces: true,
            fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
            fontSize: 13,
            lineHeight: 21,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            lineNumbersMinChars: 3,
            padding: { top: 14, bottom: 14 },
            wordWrap: 'off',
            renderLineHighlight: 'gutter',
          }}
        />
      </div>

      <div className={`json-status ${parseError ? 'bad' : isValid ? 'ok' : 'bad'}`}>
        {parseError ? (
          <>
            <Icon name="alert" style={{ width: 14, height: 14 }} />
            JSON parse error{parseError.line ? ` · line ${parseError.line}` : ''}: {parseError.message}
          </>
        ) : policyErrors > 0 ? (
          <>
            <Icon name="warn" style={{ width: 14, height: 14, color: 'var(--warn)' }} />
            <span style={{ color: 'var(--warn)' }}>{policyErrors} policy error{policyErrors !== 1 ? 's' : ''} — see Validation</span>
          </>
        ) : (
          <>
            <Icon name="check" style={{ width: 14, height: 14 }} />
            Valid JSON · schema OK · {lineCount} lines
          </>
        )}
      </div>
    </div>
  )
}
