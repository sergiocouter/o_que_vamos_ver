import { getStore } from '@netlify/blobs'
import { createMatcher, type IptvIndex, type IptvMatcher, type IptvQueryItem } from '../lib/iptv.ts'

// Selo "Tem no IPTV": recebe os títulos da lista e devolve os ids dos que existem no catálogo do provedor.

const MAX_ITEMS = 1000
const CACHE_MS = 5 * 60 * 1000

let cached: { matcher: IptvMatcher; at: number } | undefined

async function getMatcher(): Promise<IptvMatcher> {
  const now = Date.now()
  if (cached && now - cached.at < CACHE_MS) return cached.matcher
  const index = (await getStore('iptv').get('index', { type: 'json' })) as IptvIndex | null
  cached = { matcher: createMatcher(index, new Date(now)), at: now }
  return cached.matcher
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

const MEDIA_TYPES = new Set(['movie', 'tv', 'reality'])

function toQueryItem(raw: unknown): IptvQueryItem | null {
  if (!raw || typeof raw !== 'object') return null
  const { id, mediaType, tmdbId, title, originalTitle, releaseYear } = raw as Record<string, unknown>
  if (typeof id !== 'string' || typeof title !== 'string' || typeof mediaType !== 'string' || !MEDIA_TYPES.has(mediaType)) return null
  return {
    id,
    mediaType: mediaType as IptvQueryItem['mediaType'],
    title: title.slice(0, 300),
    tmdbId: typeof tmdbId === 'number' ? tmdbId : undefined,
    originalTitle: typeof originalTitle === 'string' ? originalTitle.slice(0, 300) : undefined,
    releaseYear: typeof releaseYear === 'number' ? releaseYear : undefined,
  }
}

export default async function handler(request: Request) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Corpo inválido.' }, 400)
  }
  const rawItems = (body as { items?: unknown } | null)?.items
  if (!Array.isArray(rawItems) || rawItems.length > MAX_ITEMS) return json({ error: 'Envie até 1000 títulos em "items".' }, 400)
  const items = rawItems.map(toQueryItem).filter((item): item is IptvQueryItem => item !== null)

  try {
    return json({ available: (await getMatcher())(items) })
  } catch (error) {
    console.error(`Selo do IPTV: falha ao ler o índice. ${error instanceof Error ? error.message : String(error)}`)
    return json({ available: [] })
  }
}
