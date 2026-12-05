import type { AppSettings } from '../types/champion'

interface Props {
  settings: AppSettings
  onChange: (settings: AppSettings) => void
  onClose: () => void
}

export function SettingsModal({ settings, onChange, onClose }: Props) {
  const toggle = (key: keyof AppSettings) => {
    onChange({ ...settings, [key]: !settings[key] })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-lol-card border border-lol-border rounded-xl w-full max-w-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-lol-text-light">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-11 min-h-11 -mr-2 flex items-center justify-center rounded-lg text-lol-text hover:text-lol-text-light text-xl leading-none"
            aria-label="Close settings"
          >
            ×
          </button>
        </div>

        <div className="space-y-3">
          <ToggleRow
            label="Colorblind Mode"
            description="Blue and yellow match tiles"
            checked={settings.colorblind}
            onChange={() => toggle('colorblind')}
          />
          <ToggleRow
            label="Scale to Fit"
            description="Fit Classic grid to screen width"
            checked={settings.scaleToFit}
            onChange={() => toggle('scaleToFit')}
          />
          <ToggleRow
            label="Hard Mode"
            description="Hide names in search dropdown"
            checked={settings.hardMode}
            onChange={() => toggle('hardMode')}
          />
        </div>
      </div>
    </div>
  )
}

function ToggleRow({ label, description, checked, onChange }: {
  label: string; description: string; checked: boolean; onChange: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-11">
      <div>
        <p className="text-sm text-lol-text-light">{label}</p>
        <p className="text-xs text-lol-text">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        className={`relative flex-shrink-0 w-12 h-7 rounded-full transition-colors ${
          checked ? 'bg-lol-gold' : 'bg-lol-border'
        }`}
      >
        <div
          className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}
