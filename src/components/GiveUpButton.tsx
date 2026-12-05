import { useState } from 'react'

interface Props {
  onClick: () => void
}

export function GiveUpButton({ onClick }: Props) {
  const [confirming, setConfirming] = useState(false)

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setConfirming(false)
            onClick()
          }}
          className="min-h-11 px-3.5 py-2 rounded-lg text-xs font-medium text-lol-red bg-lol-red/10 border border-lol-red/30 hover:bg-lol-red/20 transition-colors"
        >
          Confirm give up
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="min-h-11 px-3 py-2 rounded-lg text-xs text-lol-text hover:text-lol-text-light transition-colors"
        >
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="min-h-11 px-4 py-2 text-xs text-lol-text/75 hover:text-lol-red transition-colors rounded-lg"
    >
      Give Up
    </button>
  )
}
