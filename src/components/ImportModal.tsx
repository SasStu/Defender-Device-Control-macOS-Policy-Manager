import { useState, useRef } from 'react'
import type { Policy, MobileconfigWrapper } from '../lib/types'
import { parseMobileconfig } from '../lib/parseMobileconfig'
import { Icon } from './icons'
import { Btn, Modal } from './primitives'

interface ImportModalProps {
  onClose: () => void
  onImport: (result: { policy: Policy; wrapper: MobileconfigWrapper }) => void
  toast: (msg: string, kind?: 'ok' | 'err') => void
}

export function ImportModal({ onClose, onImport, toast }: ImportModalProps) {
  const [drag, setDrag] = useState(false)
  const [err,  setErr]  = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleText = (text: string, name?: string) => {
    try {
      const result = parseMobileconfig(text)
      onImport(result)
      toast(`Imported ${name ?? 'profile'}`)
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  const onFile = (file: File | null | undefined) => {
    if (!file) return
    const r = new FileReader()
    r.onload = () => handleText(String(r.result), file.name)
    r.readAsText(file)
  }

  return (
    <Modal icon="upload"
      title="Import .mobileconfig"
      sub="Round-trip an existing Defender device-control profile"
      onClose={onClose}
      foot={
        <>
          <div className="spacer" />
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn kind="primary" icon="upload" onClick={() => fileRef.current?.click()}>Choose file</Btn>
        </>
      }
    >
      <div
        className={`dropzone${drag ? ' drag' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}
      >
        <Icon name="upload" />
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-hi)' }}>Drop a .mobileconfig file here</div>
        <div style={{ fontSize: 12.5, marginTop: 4 }}>or click to browse · we'll parse the embedded policy JSON</div>
        <input ref={fileRef} type="file" accept=".mobileconfig,.xml,.plist" style={{ display: 'none' }}
          onChange={e => onFile(e.target.files?.[0])} />
      </div>

      {err && (
        <div className="val-item error" style={{ marginTop: 14, cursor: 'default' }}>
          <Icon name="alert" className="vicn" />
          <div className="val-msg">{err}</div>
        </div>
      )}

      <div className="muted" style={{ fontSize: 12, marginTop: 14, lineHeight: 1.5 }}>
        Importing replaces the current policy. The wrapper metadata (UUID, identifier, organization) is preserved for re-export.
      </div>
    </Modal>
  )
}
