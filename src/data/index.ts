import {
  fetchChampionsCore,
  fetchAbilitiesByChampion,
  fetchSkinsByChampion,
  type DbChampionCoreRow,
  type DbAbilityGroupRow,
  type DbSkinGroupRow,
} from '../utils/db'
import type { Champion, GameMode } from '../types/champion'

const CACHE_TTL_MS = 12 * 60 * 60 * 1000
const CORE_CACHE_KEY = 'loldle_cache_v1_champions'
const ABILITIES_CACHE_KEY = 'loldle_cache_v1_abilities'
const SKINS_CACHE_KEY = 'loldle_cache_v1_skins'

let champions: Champion[] = []
let loaded = false
let abilitiesLoaded = false
let skinsLoaded = false
let loadPromise: Promise<Champion[]> | null = null
let abilitiesPromise: Promise<void> | null = null
let skinsPromise: Promise<void> | null = null
let championsById = new Map<string, Champion>()
let championsByName = new Map<string, Champion>()
let searchIndex: { champion: Champion; normalizedName: string }[] = []
let modePools = new Map<GameMode, Champion[]>()

const ABILITY_MODES = new Set<GameMode>(['ability', 'spellName', 'allAbilities', 'passive'])
const SKIN_MODES = new Set<GameMode>(['splash', 'skinName'])

const ABILITY_ORDER = new Map([
  ['P', 0],
  ['Q', 1],
  ['W', 2],
  ['E', 3],
  ['R', 4],
])

const FEET_CHAMPIONS = new Set([
  'Akali', 'Akshan', 'Alistar', 'Amumu', 'Ashe', 'Azir', 'Blitzcrank',
  'Brand', 'Briar', 'Caitlyn', 'Camille', 'Diana', 'Elise', 'Evelynn',
  'Fiddlesticks', 'Fizz', 'Galio', 'Gnar', 'Gwen', 'Hecarim', 'Irelia',
  'JarvanIV', 'Jhin', 'Kennen', 'Khazix', 'Kindred', 'Kled', 'LeeSin',
  'Malzahar', 'MasterYi', 'Milio', 'Morgana', 'Nautilus', 'Neeko',
  'Nidalee', 'Orianna', 'Poppy', 'Shaco', 'Smolder', 'Sylas', 'Syndra',
  'Teemo', 'Thresh', 'Trundle', 'Twitch', 'Varus', 'Vex', 'Vi', 'Viktor',
  'XinZhao', 'Zed', 'Ziggs', 'Zoe', 'Zyra', 'Yunara',
])

interface CacheEnvelope<T> {
  ts: number
  data: T
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEnvelope<T>
    if (!parsed || typeof parsed.ts !== 'number' || Date.now() - parsed.ts > CACHE_TTL_MS) {
      localStorage.removeItem(key)
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    const payload: CacheEnvelope<T> = { ts: Date.now(), data }
    localStorage.setItem(key, JSON.stringify(payload))
  } catch {
    return
  }
}

function mapDbChampionCore(row: DbChampionCoreRow): Champion {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    gender: row.gender,
    positions: row.positions,
    species: row.species,
    resource: row.resource,
    rangeType: row.range_type,
    regions: row.regions,
    releaseYear: row.release_year,
    icon: row.icon_url,
    splash: row.splash_url,
    quote: row.quote,
    emojiClue: row.emoji_clue,
    abilities: [],
    skins: [],
  }
}

const MODE_FILTERS: Partial<Record<GameMode, (champion: Champion) => boolean>> = {
  quote: champion => !!champion.quote,
  emoji: champion => !!champion.emojiClue,
  ability: champion => champion.abilities.length > 0,
  spellName: champion => champion.abilities.length > 0,
  allAbilities: champion => champion.abilities.length > 0,
  passive: champion => champion.abilities.some(ability => ability.slot === 'P'),
  feet: champion => FEET_CHAMPIONS.has(champion.id),
  warped: champion => !!champion.splash,
  pixel: champion => !!champion.icon,
  colorShift: champion => !!champion.icon,
  zoomedIcon: champion => !!champion.icon,
  skinName: champion => champion.skins.length > 0,
  backwardsQuote: champion => !!champion.quote && champion.quote.split(' ').length >= 3,
}

function rebuildModePools() {
  modePools = new Map(
    Object.entries(MODE_FILTERS).map(([mode, filter]) => [
      mode as GameMode,
      champions.filter(filter),
    ])
  )
}

function indexChampions(nextChampions: Champion[]) {
  champions = nextChampions
  championsById = new Map(nextChampions.map(champion => [champion.id, champion]))
  championsByName = new Map(nextChampions.map(champion => [champion.name.toLowerCase(), champion]))
  searchIndex = nextChampions.map(champion => ({
    champion,
    normalizedName: champion.name.toLowerCase(),
  }))
  rebuildModePools()
}

function applyAbilities(rows: DbAbilityGroupRow[]) {
  for (const row of rows) {
    const champ = championsById.get(row.champion_id)
    if (!champ) continue
    champ.abilities = [...(row.abilities || [])]
      .sort((a, b) => (ABILITY_ORDER.get(a.slot) ?? 5) - (ABILITY_ORDER.get(b.slot) ?? 5))
      .map(a => ({
        name: a.name,
        icon: a.icon_url,
        slot: a.slot as 'P' | 'Q' | 'W' | 'E' | 'R',
      }))
  }
  abilitiesLoaded = true
  rebuildModePools()
}

function applySkins(rows: DbSkinGroupRow[]) {
  for (const row of rows) {
    const champ = championsById.get(row.champion_id)
    if (!champ) continue
    champ.skins = [...(row.skins || [])]
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
      .map(s => ({
        id: s.id,
        name: s.name,
        splash: s.splash_url,
      }))
  }
  skinsLoaded = true
  rebuildModePools()
}

function hydrateFromCacheIfAvailable(): boolean {
  const cachedCore = readCache<DbChampionCoreRow[]>(CORE_CACHE_KEY)
  if (!cachedCore || cachedCore.length === 0) return false

  indexChampions(cachedCore.map(mapDbChampionCore))
  const cachedAbilities = readCache<DbAbilityGroupRow[]>(ABILITIES_CACHE_KEY)
  if (cachedAbilities && cachedAbilities.length > 0) {
    applyAbilities(cachedAbilities)
  }
  const cachedSkins = readCache<DbSkinGroupRow[]>(SKINS_CACHE_KEY)
  if (cachedSkins && cachedSkins.length > 0) {
    applySkins(cachedSkins)
  }
  loaded = true
  return true
}

export function isChampionsLoaded(): boolean {
  if (!loaded) {
    hydrateFromCacheIfAvailable()
  }
  return loaded
}

export async function loadChampions(): Promise<Champion[]> {
  if (isChampionsLoaded()) return champions
  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    const rows = await fetchChampionsCore()
    if (rows.length === 0) {
      throw new Error('No champion data returned from the configured database')
    }

    indexChampions(rows.map(mapDbChampionCore))
    writeCache(CORE_CACHE_KEY, rows)
    loaded = true
    return champions
  })()

  try {
    return await loadPromise
  } catch (err) {
    loadPromise = null
    loaded = false
    throw err
  }
}

export function hasModeData(mode: GameMode): boolean {
  if (!loaded) return false
  if (ABILITY_MODES.has(mode) && !abilitiesLoaded) return false
  if (SKIN_MODES.has(mode) && !skinsLoaded) return false
  return true
}

async function loadAbilities(): Promise<void> {
  if (abilitiesLoaded) return
  const cached = readCache<DbAbilityGroupRow[]>(ABILITIES_CACHE_KEY)
  if (cached && cached.length > 0) {
    applyAbilities(cached)
    return
  }
  if (abilitiesPromise) return abilitiesPromise

  abilitiesPromise = (async () => {
    const rows = await fetchAbilitiesByChampion()
    applyAbilities(rows)
    if (rows.length > 0) writeCache(ABILITIES_CACHE_KEY, rows)
  })()

  try {
    await abilitiesPromise
  } catch (err) {
    abilitiesPromise = null
    throw err
  }
}

async function loadSkins(): Promise<void> {
  if (skinsLoaded) return
  const cached = readCache<DbSkinGroupRow[]>(SKINS_CACHE_KEY)
  if (cached && cached.length > 0) {
    applySkins(cached)
    return
  }
  if (skinsPromise) return skinsPromise

  skinsPromise = (async () => {
    const rows = await fetchSkinsByChampion()
    applySkins(rows)
    if (rows.length > 0) writeCache(SKINS_CACHE_KEY, rows)
  })()

  try {
    await skinsPromise
  } catch (err) {
    skinsPromise = null
    throw err
  }
}

export async function ensureModeData(mode: GameMode): Promise<void> {
  if (!loaded) await loadChampions()
  if (ABILITY_MODES.has(mode)) await loadAbilities()
  if (SKIN_MODES.has(mode)) await loadSkins()
}

export function getChampions(): Champion[] {
  return champions
}

export function getChampionById(id: string): Champion | undefined {
  return championsById.get(id)
}

export function getChampionByName(name: string): Champion | undefined {
  return championsByName.get(name.toLowerCase())
}

export function getRandomChampion(exclude?: string[], mode?: GameMode): Champion {
  const basePool = mode ? (modePools.get(mode) ?? champions) : champions
  let pool = basePool
  if (exclude?.length) {
    const excludedIds = new Set(exclude)
    pool = basePool.filter(champion => !excludedIds.has(champion.id))
  }
  if (pool.length === 0) {
    pool = champions
  }
  if (pool.length === 0) throw new Error('No champions loaded')
  return pool[Math.floor(Math.random() * pool.length)]
}

const MAX_SEARCH_RESULTS = 8

export function searchChampions(query: string, excludedIds?: ReadonlySet<string>): Champion[] {
  const q = query.trim().toLowerCase()
  if (!q) return []

  const startsWith: Champion[] = []
  const contains: Champion[] = []
  for (const entry of searchIndex) {
    if (excludedIds?.has(entry.champion.id)) continue
    if (entry.normalizedName.startsWith(q)) {
      startsWith.push(entry.champion)
      if (startsWith.length === MAX_SEARCH_RESULTS) return startsWith
    } else if (entry.normalizedName.includes(q)) {
      contains.push(entry.champion)
    }
  }
  return startsWith.concat(contains).slice(0, MAX_SEARCH_RESULTS)
}

export function getWrongGuesses(guessIds: string[], targetId: string): Champion[] {
  return guessIds
    .filter(id => id !== targetId)
    .map(id => championsById.get(id))
    .filter((c): c is Champion => c !== undefined)
}
