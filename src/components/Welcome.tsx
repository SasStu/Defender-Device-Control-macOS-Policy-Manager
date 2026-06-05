import { Icon } from './icons'

interface WelcomeProps {
  onNew: () => void
  onSample: () => void
  onImport: () => void
  onPaste: () => void
  onPasteMobileconfig: () => void
}

export function Welcome({ onNew, onSample, onImport, onPaste, onPasteMobileconfig }: WelcomeProps) {
  return (
    <div className="welcome">
      <div className="welcome-inner">
        <div className="welcome-mark"><Icon name="shieldcheck" /></div>
        <h1>Device Control Policy Editor</h1>
        <p>Author, validate, and export Microsoft Defender for Endpoint device-control policies for macOS — code-first, with form helpers and live validation.</p>
        <div className="welcome-actions">
          <button className="wcard" onClick={onNew}>
            <div className="wc-icn"><Icon name="plus" /></div>
            <h3>Start from blank</h3>
            <p>A minimal deny-all baseline you can build on.</p>
          </button>
          <button className="wcard" onClick={onSample}>
            <div className="wc-icn"><Icon name="beaker" /></div>
            <h3>Open sample policy</h3>
            <p>A managed baseline with groups, rules &amp; audit entries.</p>
          </button>
          <button className="wcard" onClick={onImport}>
            <div className="wc-icn"><Icon name="upload" /></div>
            <h3>Import .mobileconfig</h3>
            <p>Round-trip an existing configuration profile.</p>
          </button>
          <button className="wcard" onClick={onPasteMobileconfig}>
            <div className="wc-icn"><Icon name="clipboard" /></div>
            <h3>Paste .mobileconfig</h3>
            <p>Parse a full configuration profile from the clipboard.</p>
          </button>
          <button className="wcard" onClick={onPaste}>
            <div className="wc-icn"><Icon name="braces" /></div>
            <h3>Paste JSON</h3>
            <p>Drop raw policy JSON into the source editor.</p>
          </button>
        </div>
      </div>
    </div>
  )
}
