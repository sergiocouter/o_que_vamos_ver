import type { IptvSource } from '../lib/iptv'
import { supabase } from '../lib/supabase'
import type { LibraryItem } from '../types'

/** Provedor IPTV da casa (só quem é da casa lê; sem cadastro → null). */
export async function getHouseholdIptv(householdId: string): Promise<IptvSource | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('household_iptv')
    .select('server, username, password')
    .eq('household_id', householdId)
    .maybeSingle()
  if (error || !data) return null
  return { server: data.server, username: data.username, password: data.password }
}

export interface IptvInfo {
  /** Ids dos títulos que existem no catálogo IPTV (selo "Tem no IPTV"). */
  available: Set<string>
  /** Canais de esporte ao vivo para o card "Ao vivo no IPTV". */
  sports: string[]
}

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [])

/** Qualquer falha vira "nada" (o selo e o card só não aparecem). */
export async function getIptvInfo(items: LibraryItem[], signal?: AbortSignal): Promise<IptvInfo> {
  const response = await fetch('/.netlify/functions/iptv', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      items: items.map(({ id, mediaType, tmdbId, title, originalTitle, releaseYear }) => ({
        id, mediaType, tmdbId, title, originalTitle, releaseYear,
      })),
    }),
    signal,
  })
  if (!response.ok) return { available: new Set(), sports: [] }
  const data = (await response.json()) as { available?: unknown; sports?: unknown }
  return { available: new Set(strings(data.available)), sports: strings(data.sports) }
}
