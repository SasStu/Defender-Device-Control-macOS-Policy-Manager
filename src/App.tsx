import { Fragment, lazy, Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react'
import type { editor } from 'monaco-editor'
import type { Policy, MobileconfigWrapper, ValidationError } from './lib/types'
import { validatePolicy } from './lib/validatePolicy'
import { createNewPolicy } from './lib/createNewPolicy'
import { defaultWrapper, sampleData } from './lib/sampleData'
import { Icon } from './components/icons'
import { Btn } from './components/primitives'
import { Welcome } from './components/Welcome'
import { SourceHelper } from './components/SourceHelper'
import { GroupsView } from './components/GroupsView'
import { RulesView } from './components/RulesView'
import { SettingsView } from './components/SettingsView'
import { ValidationView } from './components/ValidationView'
import { SimulatorView } from './components/SimulatorView'
import { ExportModal } from './components/ExportModal'
import { ImportModal } from './components/ImportModal'
import { PasteMobileconfigModal } from './components/PasteMobileconfigModal'

// Monaco is large: load the JSON editor only when the JSON Source view is opened
const JsonEditor = lazy(() => import('./components/JsonEditor').then(m => ({ default: m.JsonEditor })))

type Section = 'source' | 'groups' | 'rules' | 'settings' | 'simulator' | 'validation'

// Ordered as a policy is built: groups, then rules that use them, then checks.
// The raw JSON view is an expert escape hatch, so it sits last behind a divider.
const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'groups',     label: 'Device Groups',      icon: 'group'      },
  { id: 'rules',      label: 'Enforcement Rules',  icon: 'rules'      },
  { id: 'settings',   label: 'Settings',           icon: 'sliders'    },
  { id: 'simulator',  label: 'Test a Device',      icon: 'beaker'     },
  { id: 'validation', label: 'Validation',         icon: 'shieldcheck'},
  { id: 'source',     label: 'JSON Source',       icon: 'braces'     },
]

function stableStringify(p: unknown) { return JSON.stringify(p, null, 2) }

export default function App() {
  const [policy,     setPolicy]     = useState<Policy | null>(null)
  const [wrapper,    setWrapper]    = useState<MobileconfigWrapper>(defaultWrapper)
  const [jsonText,   setJsonText]   = useState('')
  const [parseError, setParseError] = useState<{ message: string; line: number | null } | null>(null)
  const [section,    setSection]    = useState<Section>('rules')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dirty,      setDirty]      = useState(false)
  const [modal,      setModal]      = useState<'export' | 'import' | 'paste-mc' | null>(null)
  const [toasts,     setToasts]     = useState<{ id: number; msg: string; kind: 'ok' | 'err' }[]>([])
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('theme')
    const isDark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
    return isDark
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)

  // ── toast ──────────────────────────────────────────────────────────────────
  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now()
    setToasts(t => [...t, { id, msg, kind }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 2600)
  }, [])

  // ── loadPolicy — replace entire document ──────────────────────────────────
  const loadPolicy = useCallback((p: Policy, w: MobileconfigWrapper, goto: Section = 'source') => {
    setPolicy(p)
    setWrapper(w)
    const txt = stableStringify(p)
    setJsonText(txt)
    editorRef.current?.setValue(txt)
    setParseError(null)
    setDirty(false)
    setSection(goto)
    setSelectedId(null)
  }, [])

  // ── updatePolicy — called from form views ─────────────────────────────────
  const updatePolicy = useCallback((p: Policy) => {
    setPolicy(p)
    const txt = stableStringify(p)
    setJsonText(txt)
    editorRef.current?.setValue(txt)
    setDirty(true)
  }, [])

  // ── onJsonChange — called by Monaco on user typing ────────────────────────
  const onJsonChange = useCallback((txt: string) => {
    setJsonText(txt)
    setDirty(true)
    try {
      const p = JSON.parse(txt) as Policy
      setPolicy(p)
      setParseError(null)
    } catch (err) {
      const msg = (err as SyntaxError).message
      const m   = /position (\d+)/.exec(msg)
      const line = m ? txt.slice(0, Number(m[1])).split('\n').length : null
      setParseError({ message: msg.replace(/ in JSON.*/, ''), line })
    }
  }, [])

  const onEditorMount = useCallback((ed: editor.IStandaloneCodeEditor) => {
    editorRef.current = ed
  }, [])

  const formatJson = useCallback(() => {
    if (policy) {
      const txt = stableStringify(policy)
      setJsonText(txt)
      editorRef.current?.setValue(txt)
      toast('Reformatted')
    }
  }, [policy, toast])

  // ── derived ────────────────────────────────────────────────────────────────
  const errors   = useMemo(() => policy ? validatePolicy(policy) : [], [policy])
  const errCount = errors.filter(e => e.severity === 'error').length
  const warnCount= errors.filter(e => e.severity === 'warning').length

  const flagsFor = useCallback((scope: string, refId: string) => {
    let error = 0, warning = 0
    for (const e of errors) {
      if (e.scope === scope && e.refId === refId) {
        if (e.severity === 'error') error++
        else warning++
      }
    }
    return { error, warning }
  }, [errors])

  const jumpTo = useCallback((item: ValidationError) => {
    if      (item.scope === 'groups')   { setSection('groups');   setSelectedId(item.refId ?? null) }
    else if (item.scope === 'rules')    { setSection('rules');    setSelectedId(item.refId ?? null) }
    else if (item.scope === 'settings') { setSection('settings') }
    else                                { setSection('source') }
  }, [])

  // ── keyboard shortcut ⌘/Ctrl+S ────────────────────────────────────────────
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (policy) setModal('export') }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [policy])

  const groups = policy?.groups ?? []
  const rules  = policy?.rules  ?? []

  // ── App shell (always rendered) ───────────────────────────────────────────
  return (
    <div className="app">
      {/* ── Titlebar ─────────────────────────────────────────────────────── */}
      <div className="titlebar">
        <div className={policy ? 'brand brand--clickable' : 'brand'} title={policy ? 'Back to start' : undefined} onClick={policy ? () => {
          if (dirty && !window.confirm('You have unexported changes. Go back to the start screen anyway?')) return
          setPolicy(null)
        } : undefined}>
          <div className="brand-mark"><Icon name="shieldcheck" /></div>
          <div>
            <div className="brand-name"><b>Defender</b> Device Control</div>
          </div>
        </div>
        {policy && (
          <div className="doc-name">
            <Icon name="doc" className="doc-icn" style={{ width: 16, height: 16 }} />
            <span className="doc-title">{wrapper.payloadDisplayName || 'Untitled policy'}</span>
            {dirty && <span className="doc-dirty" title="Unsaved changes">•</span>}
          </div>
        )}
        <div className="bar-spacer" />
        <div className="bar-tools">
          <Btn kind="ghost" size="sm" icon={dark ? 'sun' : 'moon'} onClick={() => setDark(d => !d)} title={dark ? 'Switch to light mode' : 'Switch to dark mode'} />
          {policy && <Btn kind="ghost" size="sm" icon="beaker" onClick={() => setSection('simulator')}>Test</Btn>}
          <Btn kind="ghost" size="sm" icon="upload" onClick={() => setModal('import')}>Import</Btn>
          {policy && <Btn kind="primary" size="sm" icon="download" onClick={() => setModal('export')}>Export</Btn>}
        </div>
      </div>

      {/* ── Welcome (no policy loaded) ──────────────────────────────────── */}
      {!policy && (
        <Welcome
          onNew={()   => loadPolicy(createNewPolicy(), defaultWrapper(), 'groups')}
          onSample={()  => { const s = sampleData(); loadPolicy(s.policy, s.wrapper, 'rules') }}
          onImport={()  => setModal('import')}
          onPaste={async () => {
            try {
              const text = await navigator.clipboard.readText()
              const p = JSON.parse(text) as Policy
              loadPolicy(p, defaultWrapper(), 'source')
            } catch {
              toast('Could not read clipboard — paste your JSON into the editor manually', 'err')
              loadPolicy(createNewPolicy(), defaultWrapper(), 'source')
            }
          }}
          onPasteMobileconfig={() => setModal('paste-mc')}
        />
      )}

      {/* ── Editor body + status bar (policy loaded) ───────────────────── */}
      {policy && <><div className="app-body">
        {/* Rail */}
        <div className="rail">
          <div className="nav">
            {SECTIONS.map(s => {
              let badge: React.ReactNode = null
              if (s.id === 'groups')     badge = <span className="nav-badge">{groups.length}</span>
              if (s.id === 'rules')      badge = <span className="nav-badge">{rules.length}</span>
              if (s.id === 'validation') badge = errCount > 0
                ? <span className="nav-badge err">{errCount}</span>
                : warnCount > 0
                  ? <span className="nav-badge warnb">{warnCount}</span>
                  : <span className="nav-badge">0</span>
              return (
                <Fragment key={s.id}>
                  {s.id === 'source' && <div className="nav-sep" role="separator" />}
                  <button className={`nav-item${section === s.id ? ' active' : ''}`}
                    onClick={() => setSection(s.id)}>
                    <Icon name={s.icon} className="nav-icn" />
                    <span>{s.label}</span>
                    {badge}
                  </button>
                </Fragment>
              )
            })}
          </div>

          <div className="rail-divider" />

          <div className="rail-head" style={{ padding: '10px 16px 7px' }}>
            Outline <span className="count">{groups.length + rules.length}</span>
          </div>
          <div className="tree">
            {groups.length > 0 && <div className="rail-head" style={{ paddingTop: 4 }}>Groups</div>}
            {groups.map(g => {
              const f = flagsFor('groups', g.id)
              return (
                <div key={g.id}
                  className={`tree-node${section === 'groups' && selectedId === g.id ? ' active' : ''}`}
                  onClick={() => { setSection('groups'); setSelectedId(g.id) }}>
                  <span className="dot" style={{ background: f.error ? 'var(--deny)' : 'var(--y)' }} />
                  <span className="t-name">{g.name || 'Untitled'}</span>
                  {f.error > 0 && <Icon name="alert" style={{ width: 12, height: 12, color: 'var(--deny)' }} />}
                </div>
              )
            })}
            {rules.length > 0 && <div className="rail-head" style={{ paddingTop: 10 }}>Rules</div>}
            {rules.map((r, i) => {
              const f = flagsFor('rules', r.id)
              return (
                <div key={r.id}
                  className={`tree-node${section === 'rules' && selectedId === r.id ? ' active' : ''}`}
                  onClick={() => { setSection('rules'); setSelectedId(r.id) }}>
                  <span className="t-meta" style={{ width: 14 }}>{i + 1}</span>
                  <span className="t-name">{r.name || 'Untitled'}</span>
                  {f.error > 0 && <Icon name="alert" style={{ width: 12, height: 12, color: 'var(--deny)' }} />}
                </div>
              )
            })}
          </div>

          <div className="rail-foot">
            <Btn kind="ghost" size="sm" icon="braces"
              onClick={() => { const s = sampleData(); loadPolicy(s.policy, s.wrapper, section) }}
              title="Reload sample policy">Reset to sample</Btn>
          </div>
        </div>

        {/* Main */}
        <div className="main">
          <div className="editor-col">
            {section === 'source' && (
              <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
                <div style={{ flex: 1, display: 'flex', minWidth: 0 }}>
                  <Suspense fallback={<div className="muted" style={{ padding: 20 }}>Loading editor…</div>}>
                  <JsonEditor text={jsonText} onChange={onJsonChange} errors={errors}
                    parseError={parseError} onFormat={formatJson} onEditorMount={onEditorMount} dark={dark} />
                  </Suspense>
                </div>
              </div>
            )}
            {section === 'groups' && (
              <GroupsView policy={policy} setPolicy={updatePolicy}
                selectedId={selectedId} onSelect={setSelectedId} flagsFor={flagsFor}
                onGoToRules={() => { setSection('rules'); setSelectedId(null) }} />
            )}
            {section === 'rules' && (
              <RulesView policy={policy} setPolicy={updatePolicy}
                selectedId={selectedId} onSelect={setSelectedId} flagsFor={flagsFor} />
            )}
            {section === 'settings' && (
              <SettingsView policy={policy} setPolicy={updatePolicy} />
            )}
            {section === 'simulator' && (
              <SimulatorView policy={policy} />
            )}
            {section === 'validation' && (
              <ValidationView errors={errors} onJump={jumpTo} />
            )}
          </div>

          {section === 'source' && (
            <SourceHelper errors={errors} parseError={parseError} onJump={jumpTo} />
          )}
        </div>
      </div>

      {/* ── Status bar ───────────────────────────────────────────────────── */}
      <div className="statusbar">
        <div className={`status-item btnlike ${errCount ? 'err' : 'ok'}`} onClick={() => setSection('validation')}>
          <Icon name={errCount ? 'alert' : 'check'} />
          {errCount} error{errCount !== 1 ? 's' : ''}
        </div>
        <div className="status-item btnlike warnc" onClick={() => setSection('validation')}>
          <Icon name="warn" />{warnCount} warning{warnCount !== 1 ? 's' : ''}
        </div>
        <div className="status-item mono">{groups.length} groups · {rules.length} rules</div>
        <div className="status-spacer" />
        <div className="status-item mono">
          {parseError ? <span style={{ color: 'var(--deny)' }}>JSON invalid</span> : 'JSON ok'}
        </div>
        <div className="status-item mono">com.microsoft.wdav</div>
        <div className="status-item mono" style={{ color: 'var(--y-deep)' }}>macOS · System</div>
      </div></>}


      {/* ── Modals ────────────────────────────────────────────────────────── */}
      {modal === 'export' && policy && (
        <ExportModal policy={policy} wrapper={wrapper} setWrapper={setWrapper}
          errors={errors} toast={toast} onClose={() => setModal(null)}
          onExported={() => setDirty(false)} />
      )}
      {modal === 'import' && (
        <ImportModal toast={toast} onClose={() => setModal(null)}
          onImport={r => loadPolicy(r.policy, r.wrapper, 'rules')} />
      )}
      {modal === 'paste-mc' && (
        <PasteMobileconfigModal toast={toast} onClose={() => setModal(null)}
          onImport={r => loadPolicy(r.policy, r.wrapper, 'rules')} />
      )}

      <Toasts toasts={toasts} />
    </div>
  )
}

// ── Toasts ────────────────────────────────────────────────────────────────────
function Toasts({ toasts }: { toasts: { id: number; msg: string; kind: 'ok' | 'err' }[] }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <Icon name={t.kind === 'err' ? 'alert' : 'check'}
            style={{ color: t.kind === 'err' ? 'var(--deny)' : 'var(--allow)' }} />
          {t.msg}
        </div>
      ))}
    </div>
  )
}
