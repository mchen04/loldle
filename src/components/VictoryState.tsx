import { useState, useEffect } from 'react'
import type { Champion, GameMode } from '../types/champion'
import { generateShareText } from '../utils/storage'

interface Props {
  champion: Champion
  mode: GameMode
  guessCount: number
  givenUp?: boolean
  onNextRound: () => void
}

export function VictoryState({ champion, mode, guessCount, givenUp = false, onNextRound }: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      onNextRound()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onNextRound])

  const handleShare = () => {
    const text = generateShareText(mode, guessCount, true)
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => undefined)
  }

  return (
    <div className="flex flex-col items-center gap-2.5 sm:gap-3 slide-down">
      <div className="relative">
        <img
          src={champion.splash}
          alt={champion.name}
          decoding="async"
          className={`w-36 h-22 sm:w-44 sm:h-28 object-cover rounded-xl border-2 shadow-lg ${
            givenUp ? 'border-lol-red' : 'border-lol-gold'
          }`}
        />
        <div className={`absolute -top-2 -right-2 text-white text-[11px] font-bold px-2 py-0.5 rounded-full ${
          givenUp ? 'bg-lol-red' : 'bg-lol-green'
        }`}>
          {givenUp
            ? 'Revealed'
            : guessCount === 1 ? '1 guess' : `${guessCount} guesses`
          }
        </div>
      </div>

      <div className="text-center">
        <h3 className={`text-lg sm:text-xl font-bold ${givenUp ? 'text-lol-text-light' : 'text-lol-gold'}`}>
          {champion.name}
        </h3>
        <p className="text-lol-text text-xs italic">{champion.title}</p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onNextRound}
          className="min-h-11 px-5 py-2.5 bg-lol-gold text-lol-dark font-semibold rounded-xl
                     hover:bg-lol-text-light transition-colors text-sm"
        >
          Next Round
        </button>
        {!givenUp && (
          <button
            type="button"
            onClick={handleShare}
            className="min-h-11 px-4 py-2.5 bg-lol-card border border-lol-border rounded-xl
                       text-lol-text-light hover:bg-lol-card-hover transition-colors text-sm"
          >
            {copied ? 'Copied!' : 'Share'}
          </button>
        )}
      </div>
    </div>
  )
}
