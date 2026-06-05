import { useState, useRef, useEffect } from 'react'
import type { Policy, MobileconfigWrapper } from '../lib/types'
import { parseMobileconfig } from '../lib/parseMobileconfig'
import { Icon } from './icons'
import { Btn, Modal } from './primitives'

interface PasteMobileconfigModalProps {
  onClose: () => void
  onImport: (result: { policy: Policy; wrapper: MobileconfigWrapper }) => void
  toast: (msg: string, kind?: 'ok' | 'err') => void
}

export function PasteMobileconfigModal({ onClose, onImport, toast }: PasteMobileconfigModalProps) {
  const [text, setText] = useState('')
  const [err,  setErr]  = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    navigator.clipboard.readText().then(t => {
      if (t.trimStart().startsWith('<')) {
        setText(t)
      }
    }).catch(() => {/* clipboard unavailable — user pastes manually */})
    textareaRef.current?.focus()
  }, [])

  const handleImport = () => {
    setErr(null)
    try {
      const result = parseMobileconfig(text)
      onImport(result)
      toast('Imported profile')
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <Modal
      icon="clipboard"
      title="Paste .mobileconfig"
      sub="Paste the full XML content of a Defender device-control profile"
      onClose={onClose}
      wide
      foot={
        <>
          <div className="spacer" />
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn kind="primary" icon="upload" disabled={!text.trim()} onClick={handleImport}>
            Import
          </Btn>
        </>
      }
    >
      <textarea
        ref={textareaRef}
        className="paste-mc-area"
        value={text}
        onChange={e => { setText(e.target.value); setErr(null) }}
        placeholder={'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist ...>\n<plist version="1.0">\n  ...\n</plist>'}
        spellCheck={false}
      />

      {err && (
        <div className="val-item error" style={{ marginTop: 10, cursor: 'default' }}>
          <Icon name="alert" className="vicn" />
          <div className="val-msg">{err}</div>
        </div>
      )}

      <div className="muted" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
        The embedded policy JSON and wrapper metadata (UUID, identifier, organization) will be extracted automatically.
      </div>
    </Modal>
  )
}
