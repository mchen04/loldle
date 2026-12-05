import type { SupabaseClient } from '@supabase/supabase-js'

export type DbProvider = 'neon' | 'supabase'

export const dbProvider: DbProvider =
  (import.meta.env.VITE_DB_PROVIDER as DbProvider) === 'supabase' ? 'supabase' : 'neon'

export interface DbChampionCoreRow {
  id: string
  name: string
  title: string
  gender: string
  positions: string[]
  species: string[]
  resource: string
  range_type: string
  regions: string[]
  release_year: number
  icon_url: string
  splash_url: string
  quote: string
  emoji_clue: string
}

export interface DbAbilityItem {
  name: string
  icon_url: string
  slot: string
}

export interface DbAbilityGroupRow {
  champion_id: string
  abilities: DbAbilityItem[]
}

export interface DbSkinItem {
  id: string
  name: string
  splash_url: string
}

export interface DbSkinGroupRow {
  champion_id: string
  skins: DbSkinItem[]
}

const neonUrl = import.meta.env.VITE_NEON_DATABASE_URL as string | undefined
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let supabaseClient: SupabaseClient | null | undefined

async function queryNeonHttp<T>(query: string): Promise<T[]> {
  if (!neonUrl) {
    console.warn('VITE_NEON_DATABASE_URL not configured, no champion data available')
    return []
  }

  const host = new URL(neonUrl).hostname
  const res = await fetch(`https://${host}/sql`, {
    method: 'POST',
    headers: {
      'Neon-Connection-String': neonUrl,
      'Neon-Raw-Text-Output': 'false',
      'Neon-Array-Mode': 'false',
    },
    body: JSON.stringify({ query, params: [] }),
  })

  if (!res.ok) {
    throw new Error(`Database request failed (${res.status})`)
  }

  const data = (await res.json()) as { rows?: T[] }
  return data.rows ?? []
}

async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (supabaseClient !== undefined) return supabaseClient
  if (!supabaseUrl || !supabaseAnonKey) {
    supabaseClient = null
    return supabaseClient
  }

  const { createClient } = await import('@supabase/supabase-js')
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey)
  return supabaseClient
}

export async function fetchChampionsCore(): Promise<DbChampionCoreRow[]> {
  if (dbProvider === 'supabase') {
    const supabase = await getSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase
      .from('champions')
      .select('id, name, title, gender, positions, species, resource, range_type, regions, release_year, icon_url, splash_url, quote, emoji_clue')
      .order('name')
    if (error) throw new Error(error.message)
    return (data ?? []) as DbChampionCoreRow[]
  }

  return queryNeonHttp<DbChampionCoreRow>(`
    select
      id, name, title, gender, positions, species,
      resource, range_type, regions, release_year,
      icon_url, splash_url, quote, emoji_clue
    from public.champions
    order by name
  `)
}

export async function fetchAbilitiesByChampion(): Promise<DbAbilityGroupRow[]> {
  if (dbProvider === 'supabase') {
    const supabase = await getSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase
      .from('abilities')
      .select('champion_id, name, icon_url, slot')
    if (error) throw new Error(error.message)
    const grouped = new Map<string, DbAbilityItem[]>()
    for (const row of (data ?? []) as (DbAbilityItem & { champion_id: string })[]) {
      const list = grouped.get(row.champion_id)
      if (list) list.push({ name: row.name, icon_url: row.icon_url, slot: row.slot })
      else grouped.set(row.champion_id, [{ name: row.name, icon_url: row.icon_url, slot: row.slot }])
    }
    return [...grouped.entries()].map(([champion_id, abilities]) => ({ champion_id, abilities }))
  }

  return queryNeonHttp<DbAbilityGroupRow>(`
    select
      champion_id,
      json_agg(
        json_build_object('name', name, 'icon_url', icon_url, 'slot', slot)
        order by case slot when 'P' then 0 when 'Q' then 1 when 'W' then 2 when 'E' then 3 when 'R' then 4 else 5 end
      ) as abilities
    from public.abilities
    group by champion_id
  `)
}

export async function fetchSkinsByChampion(): Promise<DbSkinGroupRow[]> {
  if (dbProvider === 'supabase') {
    const supabase = await getSupabaseClient()
    if (!supabase) return []
    const { data, error } = await supabase
      .from('skins')
      .select('champion_id, id, name, splash_url')
    if (error) throw new Error(error.message)
    const grouped = new Map<string, DbSkinItem[]>()
    for (const row of (data ?? []) as (DbSkinItem & { champion_id: string })[]) {
      const list = grouped.get(row.champion_id)
      if (list) list.push({ id: row.id, name: row.name, splash_url: row.splash_url })
      else grouped.set(row.champion_id, [{ id: row.id, name: row.name, splash_url: row.splash_url }])
    }
    return [...grouped.entries()].map(([champion_id, skins]) => ({ champion_id, skins }))
  }

  return queryNeonHttp<DbSkinGroupRow>(`
    select
      champion_id,
      json_agg(json_build_object('id', id, 'name', name, 'splash_url', splash_url) order by id) as skins
    from public.skins
    group by champion_id
  `)
}
