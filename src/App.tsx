import { lazy, Suspense, useState, useEffect, useRef } from 'react'
import type { ComponentType } from 'react'
import type { GameMode, AppSettings } from './types/champion'
import { loadChampions, getChampions, isChampionsLoaded, hasModeData, ensureModeData } from './data'
import { ClassicMode } from './modes/ClassicMode'
import { loadSettings, saveSettings } from './utils/storage'

const SettingsModal = lazy(() => import('./components/SettingsModal').then(m => ({ default: m.SettingsModal })))
const StatsModal = lazy(() => import('./components/StatsModal').then(m => ({ default: m.StatsModal })))

const MODES: { key: GameMode; label: string; icon: string }[] = [
  { key: 'classic', label: 'Classic', icon: '🎯' },
  { key: 'quote', label: 'Quote', icon: '💬' },
  { key: 'ability', label: 'Ability', icon: '✨' },
  { key: 'emoji', label: 'Emoji', icon: '😀' },
  { key: 'splash', label: 'Splash', icon: '🖼️' },
  { key: 'title', label: 'Title', icon: '👑' },
  { key: 'pixel', label: 'Pixel', icon: '🔲' },
  { key: 'spellName', label: 'Spell', icon: '📜' },
  { key: 'feet', label: 'Feet', icon: '🦶' },
  { key: 'whoami', label: 'Who?', icon: '🕵️' },
  { key: 'anagram', label: 'Anagram', icon: '🔤' },
  { key: 'missingLetters', label: 'Fill In', icon: '🔡' },
  { key: 'skinName', label: 'Skin', icon: '🎨' },
  { key: 'allAbilities', label: 'Kit', icon: '🃏' },
  { key: 'zoomedIcon', label: 'Zoomed', icon: '🔍' },
  { key: 'warped', label: 'Warped', icon: '🌀' },
  { key: 'colorShift', label: 'Colors', icon: '🌈' },
  { key: 'backwardsQuote', label: 'Scramble', icon: '🔀' },
  { key: 'passive', label: 'Passive', icon: '💠' },
]

const MODE_COMPONENT: Record<GameMode, ComponentType<{ settings: AppSettings }>> = {
  classic: ClassicMode,
  quote: lazy(() => import('./modes/QuoteMode').then(module => ({ default: module.QuoteMode }))),
  ability: lazy(() => import('./modes/AbilityMode').then(module => ({ default: module.AbilityMode }))),
  emoji: lazy(() => import('./modes/EmojiMode').then(module => ({ default: module.EmojiMode }))),
  splash: lazy(() => import('./modes/SplashMode').then(module => ({ default: module.SplashMode }))),
  title: lazy(() => import('./modes/TitleMode').then(module => ({ default: module.TitleMode }))),
  pixel: lazy(() => import('./modes/PixelMode').then(module => ({ default: module.PixelMode }))),
  spellName: lazy(() => import('./modes/SpellNameMode').then(module => ({ default: module.SpellNameMode }))),
  feet: lazy(() => import('./modes/FeetMode').then(module => ({ default: module.FeetMode }))),
  whoami: lazy(() => import('./modes/WhoAmIMode').then(module => ({ default: module.WhoAmIMode }))),
  anagram: lazy(() => import('./modes/AnagramMode').then(module => ({ default: module.AnagramMode }))),
  missingLetters: lazy(() => import('./modes/MissingLettersMode').then(module => ({ default: module.MissingLettersMode }))),
  skinName: lazy(() => import('./modes/SkinNameMode').then(module => ({ default: module.SkinNameMode }))),
  allAbilities: lazy(() => import('./modes/AllAbilitiesMode').then(module => ({ default: module.AllAbilitiesMode }))),
  zoomedIcon: lazy(() => import('./modes/ZoomedIconMode').then(module => ({ default: module.ZoomedIconMode }))),
  warped: lazy(() => import('./modes/WarpedMode').then(module => ({ default: module.WarpedMode }))),
  colorShift: lazy(() => import('./modes/ColorShiftMode').then(module => ({ default: module.ColorShiftMode }))),
  backwardsQuote: lazy(() => import('./modes/BackwardsQuoteMode').then(module => ({ default: module.BackwardsQuoteMode }))),
  passive: lazy(() => import('./modes/PassiveMode').then(module => ({ default: module.PassiveMode }))),
}

const initialChampionsReady = isChampionsLoaded()
if (!initialChampionsReady) {
  void loadChampions().catch(() => undefined)
}

type LoadState = 'loading' | 'ready' | 'error'

export default function App() {
  const [activeMode, setActiveMode] = useState<GameMode>('classic')
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const [showSettings, setShowSettings] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [loadState, setLoadState] = useState<LoadState>(() => (isChampionsLoaded() ? 'ready' : 'loading'))
  const [, setModeDataVersion] = useState(0)
  const [modeError, setModeError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [modeAttempt, setModeAttempt] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)

  const modeReady = loadState === 'ready' && hasModeData(activeMode)

  useEffect(() => {
    let cancelled = false
    loadChampions()
      .then(() => {
        if (cancelled) return
        setLoadError(null)
        setLoadState('ready')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setLoadError(err instanceof Error ? err.message : 'Failed to load champion data')
        setLoadState('error')
      })

    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  useEffect(() => {
    if (loadState !== 'ready' || hasModeData(activeMode)) return

    let cancelled = false
    ensureModeData(activeMode)
      .then(() => {
        if (cancelled) return
        setModeError(null)
        setModeDataVersion(v => v + 1)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setModeError(err instanceof Error ? err.message : 'Failed to load mode data')
      })

    return () => {
      cancelled = true
    }
  }, [activeMode, loadState, modeAttempt])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettings(false)
        setShowStats(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  if (loadState === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <div className="w-7 h-7 border-2 border-lol-gold/30 border-t-lol-gold rounded-full animate-spin" />
        <p className="text-lol-text text-sm">Loading champions...</p>
      </div>
    )
  }

  if (loadState === 'error' || getChampions().length === 0) {
    return (
      <div className="flex items-center justify-center h-full px-4">
        <div className="max-w-sm text-center space-y-3">
          <h1 className="text-lg font-semibold text-lol-text-light">Champions unavailable</h1>
          <p className="text-sm text-lol-text">{loadError ?? 'Could not load champion data.'}</p>
          <button
            onClick={() => {
              setLoadState('loading')
              setLoadAttempt(attempt => attempt + 1)
            }}
            className="min-h-11 px-5 py-2.5 bg-lol-gold text-lol-darker rounded-lg text-sm font-semibold hover:bg-lol-text-light transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const ActiveComponent = MODE_COMPONENT[activeMode]
  const activeLabel = MODES.find(m => m.key === activeMode)

  const selectMode = (key: GameMode) => {
    setModeError(null)
    setActiveMode(key)
    setMenuOpen(false)
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <header className="flex-shrink-0 bg-lol-darker border-b border-lol-border z-40 pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between px-2 sm:px-3 min-h-12">
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-lg font-bold tracking-wide pl-1 flex-shrink-0">
              <span className="text-lol-gold">LoL</span>
              <span className="text-lol-text-light">dle</span>
            </h1>
            <button
              onClick={() => setMenuOpen(o => !o)}
              className="md:hidden flex items-center gap-1.5 min-h-11 px-3 py-1.5 text-xs text-lol-gold bg-lol-gold/10 border border-lol-gold/25 rounded-full font-medium active:bg-lol-gold/20 transition-colors"
              aria-label="Switch game mode"
              aria-expanded={menuOpen}
            >
              <span>{activeLabel?.icon}</span>
              <span className="truncate">{activeLabel?.label}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`}>
                <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button
              onClick={() => setShowStats(true)}
              className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-lol-text hover:text-lol-text-light hover:bg-lol-card/60 transition-colors"
              aria-label="Statistics"
              title="Statistics"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="10" width="4" height="8" rx="1" fill="currentColor" />
                <rect x="8" y="6" width="4" height="12" rx="1" fill="currentColor" />
                <rect x="14" y="2" width="4" height="16" rx="1" fill="currentColor" />
              </svg>
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="min-w-11 min-h-11 flex items-center justify-center rounded-lg text-lol-text hover:text-lol-text-light hover:bg-lol-card/60 transition-colors"
              aria-label="Settings"
              title="Settings"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
              </svg>
            </button>
          </div>
        </div>

        <nav className="hidden md:flex flex-wrap gap-1 justify-center px-3 pb-2" role="tablist">
          {MODES.map(mode => (
            <button
              key={mode.key}
              onClick={() => selectMode(mode.key)}
              role="tab"
              aria-selected={activeMode === mode.key}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all
                ${activeMode === mode.key
                  ? 'bg-lol-gold/20 text-lol-gold ring-1 ring-lol-gold/30'
                  : 'text-lol-text hover:text-lol-text-light hover:bg-lol-card'
                }`}
            >
              <span className="text-sm leading-none">{mode.icon}</span>
              <span>{mode.label}</span>
            </button>
          ))}
        </nav>
      </header>

      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
          <div ref={menuRef} className="relative mt-[calc(3rem+env(safe-area-inset-top))] mx-2 drawer-in">
            <div className="bg-lol-card border border-lol-border rounded-xl p-3 shadow-2xl max-h-[70svh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-1.5">
                {MODES.map(mode => (
                  <button
                    key={mode.key}
                    onClick={() => selectMode(mode.key)}
                    className={`min-h-14 flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-center transition-all
                      ${activeMode === mode.key
                        ? 'bg-lol-gold/20 text-lol-gold ring-1 ring-lol-gold/30'
                        : 'text-lol-text hover:text-lol-text-light hover:bg-lol-card-hover active:bg-lol-card-hover'
                      }`}
                  >
                    <span className="text-lg leading-none">{mode.icon}</span>
                    <span className="text-[11px] font-medium leading-tight">{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 min-h-0 overflow-hidden pb-[env(safe-area-inset-bottom)]">
        <div className="h-full max-w-5xl mx-auto px-3 py-2 sm:py-3">
          {modeError ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-4">
              <p className="text-sm text-lol-text">{modeError}</p>
              <button
                onClick={() => setModeAttempt(a => a + 1)}
                className="min-h-11 px-4 py-2 bg-lol-gold text-lol-darker rounded-lg text-sm font-semibold"
              >
                Retry
              </button>
            </div>
          ) : !modeReady ? (
            <div className="h-full flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-lol-gold/30 border-t-lol-gold rounded-full animate-spin" />
              <p className="text-lol-text text-sm">Loading mode...</p>
            </div>
          ) : (
            <Suspense fallback={<div className="h-full flex items-center justify-center text-lol-text text-sm">Loading mode...</div>}>
              <ActiveComponent key={activeMode} settings={settings} />
            </Suspense>
          )}
        </div>
      </main>

      {showSettings && (
        <Suspense fallback={null}>
          <SettingsModal
            settings={settings}
            onChange={setSettings}
            onClose={() => setShowSettings(false)}
          />
        </Suspense>
      )}
      {showStats && (
        <Suspense fallback={null}>
          <StatsModal onClose={() => setShowStats(false)} />
        </Suspense>
      )}
    </div>
  )
}
