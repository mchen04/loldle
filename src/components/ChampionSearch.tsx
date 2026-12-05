import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react'
import type { Champion } from '../types/champion'
import { searchChampions } from '../data'

interface Props {
  onSelect: (champion: Champion) => void
  disabled?: boolean
  usedIds?: string[]
  placeholder?: string
  hardMode?: boolean
}

export function ChampionSearch({ onSelect, disabled, usedIds = [], placeholder = 'Type champion name...', hardMode = false }: Props) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [openAbove, setOpenAbove] = useState(false)
  const [maxH, setMaxH] = useState(220)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const usedIdSet = useMemo(() => new Set(usedIds), [usedIds])
  const results = useMemo(() => searchChampions(query, usedIdSet), [query, usedIdSet])
  const activeIndex = Math.min(selectedIndex, Math.max(results.length - 1, 0))
  const hasQuery = query.trim().length > 0
  const showDropdown = isOpen && hasQuery

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value)
    setSelectedIndex(0)
    setIsOpen(value.trim().length > 0)
  }, [])

  const handleSelect = useCallback((champion: Champion) => {
    onSelect(champion)
    setQuery('')
    setIsOpen(false)
    inputRef.current?.focus()
  }, [onSelect])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!showDropdown || results.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (results[activeIndex]) {
        handleSelect(results[activeIndex])
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false)
    }
  }, [showDropdown, results, activeIndex, handleSelect])

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isOpen])

  useLayoutEffect(() => {
    if (!showDropdown || !wrapperRef.current) return

    function recalc() {
      const rect = wrapperRef.current!.getBoundingClientRect()
      const vh = window.visualViewport?.height ?? window.innerHeight
      const spaceBelow = vh - rect.bottom
      const spaceAbove = rect.top
      const preferred = 220
      const pad = 8

      if (spaceBelow < preferred && spaceAbove > spaceBelow) {
        setOpenAbove(true)
        setMaxH(Math.max(0, Math.min(preferred, spaceAbove - pad)))
      } else {
        setOpenAbove(false)
        setMaxH(Math.max(0, Math.min(preferred, spaceBelow - pad)))
      }
    }

    recalc()

    const vv = window.visualViewport
    const target = vv ?? window
    target.addEventListener('resize', recalc)
    return () => target.removeEventListener('resize', recalc)
  }, [showDropdown])

  useEffect(() => {
    if (listRef.current && showDropdown && results.length > 0) {
      const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined
      activeEl?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex, showDropdown, results.length])

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md mx-auto flex-shrink-0">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => handleQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => hasQuery && setIsOpen(true)}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          className="w-full min-h-11 pl-3.5 pr-11 py-2.5 bg-lol-card border border-lol-border rounded-xl text-lol-text-light
                     placeholder-lol-text focus:outline-none focus:border-lol-gold transition-colors
                     disabled:opacity-50 disabled:cursor-not-allowed text-base"
          aria-label="Search champions"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          role="combobox"
        />
        {query && !disabled && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setSelectedIndex(0)
              setIsOpen(false)
              inputRef.current?.focus()
            }}
            className="absolute right-0 top-1/2 -translate-y-1/2 min-w-11 min-h-11 flex items-center justify-center text-lg text-lol-text hover:text-lol-text-light"
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          ref={listRef}
          className={`absolute z-50 w-full bg-lol-card border border-lol-border rounded-xl
                     shadow-xl overflow-y-auto scrollbar-thin
                     ${openAbove ? 'bottom-full mb-1' : 'mt-1'}`}
          style={{ maxHeight: maxH }}
          role="listbox"
        >
          {results.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-lol-text text-center">No matching champions</div>
          ) : (
            results.map((champion, i) => (
              <button
                key={champion.id}
                type="button"
                onClick={() => handleSelect(champion)}
                onMouseEnter={() => setSelectedIndex(i)}
                className={`w-full min-h-11 flex items-center gap-2.5 px-3 py-2 text-left transition-colors
                  ${i === activeIndex ? 'bg-lol-card-hover' : 'hover:bg-lol-card-hover'}`}
                role="option"
                aria-selected={i === activeIndex}
              >
                {!hardMode && (
                  <img
                    src={champion.icon}
                    alt=""
                    className="w-7 h-7 rounded"
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <span className="text-sm text-lol-text-light">{hardMode ? '???' : champion.name}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
