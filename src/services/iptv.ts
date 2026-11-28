import type { LibraryItem } from '../types'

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
