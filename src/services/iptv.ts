import type { LibraryItem } from '../types'

/** Ids dos títulos que existem no catálogo IPTV. Qualquer falha vira "nenhum" (o selo só some). */
export async function getIptvAvailability(items: LibraryItem[], signal?: AbortSignal): Promise<Set<string>> {
  if (!items.length) return new Set()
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
  if (!response.ok) return new Set()
  const data = (await response.json()) as { available?: unknown }
  return new Set(Array.isArray(data.available) ? data.available.filter((id): id is string => typeof id === 'string') : [])
}
