import { useMemo } from 'react'
import type { Policy, MobileconfigWrapper, ValidationError } from '../lib/types'
import { buildMobileconfig } from '../lib/buildMobileconfig'
import { Icon } from './icons'
import { Btn, Field, Modal } from './primitives'

interface ExportModalProps {
  policy: Policy
  wrapper: MobileconfigWrapper
  setWrapper: (w: MobileconfigWrapper) => void
  errors: ValidationError[]
  onClose: () => void
  onExported: () => void
  toast: (msg: string, kind?: 'ok' | 'err') => void
}

export function ExportModal({ policy, wrapper, setWrapper, errors, onClose, onExported, toast }: ExportModalProps) {
  const errCount = errors.filter(e => e.severity === 'error').length

  const xml = useMemo(() => {
    try { return buildMobileconfig(policy, wrapper) }
    catch (e) { return `<!-- ${(e as Error).message} -->` }
  }, [policy, wrapper])

  const download = () => {
    const blob = new Blob([xml], { type: 'application/x-apple-aspen-config' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = (wrapper.payloadIdentifier.split('.').at(-1) ?? 'device-control') + '.mobileconfig'
    a.click()
    URL.revokeObjectURL(a.href)
    toast('Exported .mobileconfig')
    onExported()
  }

  const copyXml = () => {
    navigator.clipboard?.writeText(xml)
    toast('XML copied')
  }

  return (
    <Modal wide icon="download"
      title="Export .mobileconfig"
      sub="Apple Configuration Profile · com.microsoft.wdav"
      onClose={onClose}
      foot={
        <>
          <span className={`status-item ${errCount ? 'err' : 'ok'}`} style={{ height: 30, padding: 0 }}>
            <Icon name={errCount ? 'alert' : 'check'} />
            {errCount ? `${errCount} error(s) — fix before deploying` : 'Validation passed'}
          </span>
          <div className="spacer" />
          <Btn kind="ghost" onClick={onClose}>Close</Btn>
          <Btn kind="ghost" icon="copy" onClick={copyXml}>Copy XML</Btn>
          <Btn kind="primary" icon="download" onClick={download}>Download profile</Btn>
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <Field label="Display name">
          <input className="input" value={wrapper.payloadDisplayName}
            onChange={e => setWrapper({ ...wrapper, payloadDisplayName: e.target.value })} />
        </Field>
        <Field label="Organization">
          <input className="input" value={wrapper.payloadOrganization}
            onChange={e => setWrapper({ ...wrapper, payloadOrganization: e.target.value })} />
        </Field>
        <Field label="Payload identifier">
          <input className="input mono" value={wrapper.payloadIdentifier}
            onChange={e => setWrapper({ ...wrapper, payloadIdentifier: e.target.value })} />
        </Field>
        <Field label="Scope">
          <select className="select" value={wrapper.payloadScope}
            onChange={e => setWrapper({ ...wrapper, payloadScope: e.target.value })}>
            <option>System</option>
            <option>User</option>
          </select>
        </Field>
      </div>
      <div className="subhead" style={{ marginTop: 4 }}>
        <Icon name="code" style={{ width: 13, height: 13 }} />Generated profile preview
      </div>
      <pre className="code-block">{xml}</pre>
    </Modal>
  )
}
