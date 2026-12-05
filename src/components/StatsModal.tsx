import { useMemo } from 'react'
import type { GameMode } from '../types/champion'
import { loadModeStats } from '../utils/storage'

const MODES: { key: GameMode; label: string }[] = [
  { key: 'classic', label: 'Classic' },
  { key: 'quote', label: 'Quote' },
  { key: 'ability', label: 'Ability' },
  { key: 'emoji', label: 'Emoji' },
  { key: 'splash', label: 'Splash' },
  { key: 'title', label: 'Title' },
  { key: 'pixel', label: 'Pixel' },
  { key: 'spellName', label: 'Spell' },
  { key: 'feet', label: 'Feet' },
  { key: 'whoami', label: 'Who Am I?' },
  { key: 'anagram', label: 'Anagram' },
  { key: 'missingLetters', label: 'Fill In' },
  { key: 'skinName', label: 'Skin Name' },
  { key: 'allAbilities', label: 'Full Kit' },
  { key: 'zoomedIcon', label: 'Zoomed Icon' },
  { key: 'warped', label: 'Warped' },
  { key: 'colorShift', label: 'Color Shift' },
  { key: 'backwardsQuote', label: 'Scramble' },
  { key: 'passive', label: 'Passive' },
]

interface Props {
  onClose: () => void
}

export function StatsModal({ onClose }: Props) {
  const { playedModes, totals } = useMemo(() => {
    const entries = MODES.map(mode => ({ ...mode, stats: loadModeStats(mode.key) }))
    let totalPlayed = 0
    let totalWon = 0
    let bestStreak = 0

    for (const entry of entries) {
      totalPlayed += entry.stats.gamesPlayed
      totalWon += entry.stats.gamesWon
      bestStreak = Math.max(bestStreak, entry.stats.bestStreak)
    }

    return {
      playedModes: entries.filter(entry => entry.stats.gamesPlayed > 0),
      totals: { totalPlayed, totalWon, bestStreak },
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Statistics">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-lol-card border border-lol-border rounded-xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-lol-text-light">Statistics</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-11 min-h-11 -mr-2 flex items-center justify-center rounded-lg text-lol-text hover:text-lol-text-light text-xl leading-none"
            aria-label="Close stats"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 bg-lol-darker rounded-xl p-3 text-center">
          <StatBox label="Played" value={totals.totalPlayed} />
          <StatBox
            label="Win Rate"
            value={totals.totalPlayed > 0 ? `${Math.round((totals.totalWon / totals.totalPlayed) * 100)}%` : '-'}
          />
          <StatBox label="Best Streak" value={totals.bestStreak} />
        </div>

        <div className="space-y-3 max-h-[55vh] overflow-y-auto scrollbar-thin pr-1">
          {playedModes.length === 0 ? (
            <p className="text-center text-sm text-lol-text py-6">Finish a round to track mode stats.</p>
          ) : (
            playedModes.map(({ key, label, stats }) => (
              <div key={key} className="bg-lol-darker rounded-lg p-3">
                <h3 className="text-sm font-medium text-lol-gold mb-2">{label}</h3>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <StatBox label="Played" value={stats.gamesPlayed} />
                  <StatBox label="Win Rate" value={`${Math.round((stats.gamesWon / stats.gamesPlayed) * 100)}%`} />
                  <StatBox label="Best" value={stats.bestScore === null ? '-' : stats.bestScore} />
                  <StatBox label="Streak" value={stats.currentStreak} />
                  <StatBox label="Best Streak" value={stats.bestStreak} />
                  <StatBox
                    label="Avg"
                    value={stats.gamesWon > 0 ? (stats.totalGuesses / stats.gamesWon).toFixed(1) : '-'}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-lg font-semibold text-lol-text-light">{value}</div>
      <div className="text-[10px] text-lol-text uppercase">{label}</div>
    </div>
  )
}
