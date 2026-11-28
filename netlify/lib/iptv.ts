// Selo "Tem no IPTV": índice do catálogo do provedor (Xtream) e o casamento com os títulos da lista.
// O índice guarda só ids do TMDB e, para os itens sem id, nome normalizado + ano. Nada de credenciais.

export type IptvKind = 'movie' | 'tv'

/** Item como vem de get_vod_streams / get_series (só o que usamos). */
export interface RawXtreamItem {
  name?: unknown
  tmdb_id?: unknown
  tmdb?: unknown
}

interface KindIndex {
  tmdb: number[]
  /** nome normalizado → anos encontrados (0 = sem ano) */
  names: Record<string, number[]>
}

export interface IptvIndex {
  version: 1
  updatedAt: string
  /** 'inactive' quando a conta do provedor expirou ou foi recusada: nenhum selo aparece. */
  status: 'active' | 'inactive'
  movie: KindIndex
  tv: KindIndex
  /** Canais de esporte ao vivo, sem a qualidade ("SporTV 2", "ESPN 4"). Ausente em índices antigos. */
  sports?: string[]
}

export interface IptvQueryItem {
  id: string
  mediaType: 'movie' | 'tv' | 'reality'
  tmdbId?: number
  title: string
  originalTitle?: string
  releaseYear?: number
}

const TAG_WORDS = /\b(dublado|legendado|dual audio|dual|leg|dub|nacional|4k|uhd|fhd|hd|1080p|720p)\b/g

/** Limpa o nome do provedor ("+ Duna: Parte 2 (2024) [4K] Dublado") ou da lista para comparar. */
export function cleanTitle(raw: string): { name: string; year?: number } {
  let year: number | undefined
  const name = raw
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\((\d{4})\)/g, (_, found: string) => {
      year = Number(found)
      return ' '
    })
    .replace(/^[\s+\-*#.]+/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(TAG_WORDS, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return { name, year }
}

function tmdbIdOf(item: RawXtreamItem): number | undefined {
  const id = Number(item.tmdb_id ?? item.tmdb)
  return Number.isInteger(id) && id > 0 ? id : undefined
}

function indexKind(items: RawXtreamItem[]): KindIndex {
  const tmdb = new Set<number>()
  // Sem protótipo: um título chamado "constructor" não pode cair numa propriedade herdada.
  const names: Record<string, number[]> = Object.create(null)
  for (const item of items) {
    const id = tmdbIdOf(item)
    if (id) {
      tmdb.add(id)
      continue
    }
    if (typeof item.name !== 'string') continue
    const { name, year } = cleanTitle(item.name)
    if (!name) continue
    const years = (names[name] ??= [])
    if (!years.includes(year ?? 0)) years.push(year ?? 0)
  }
  return { tmdb: [...tmdb], names }
}

const SPORTS_CHANNEL = /^\s*(sportv|espn|premiere|ge ?tv|caz[eé] ?tv)\b/i
const QUALITY = /\b(fhd|uhd|hd|sd|4k|h\.?265|hevc)\b/gi

/** Canais de esporte do card "Ao vivo no IPTV", agrupando as qualidades (FHD/HD/SD/H265) num nome só. */
export function sportsChannels(live: RawXtreamItem[]): string[] {
  const byKey = new Map<string, string>()
  for (const { name } of live) {
    if (typeof name !== 'string' || !SPORTS_CHANNEL.test(name)) continue
    const family = name.replace(/\[[^\]]*\]/g, ' ').replace(/[¹²³]/g, ' ').replace(QUALITY, ' ').replace(/\s+/g, ' ').trim()
    const key = family.toLowerCase()
    if (family && !byKey.has(key)) byKey.set(key, family)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
}

export function buildIptvIndex(vod: RawXtreamItem[], series: RawXtreamItem[], now: Date, live: RawXtreamItem[] = []): IptvIndex {
  return {
    version: 1,
    updatedAt: now.toISOString(),
    status: 'active',
    movie: indexKind(vod),
    tv: indexKind(series),
    sports: sportsChannels(live),
  }
}

export function inactiveIndex(now: Date): IptvIndex {
  return { version: 1, updatedAt: now.toISOString(), status: 'inactive', movie: { tmdb: [], names: {} }, tv: { tmdb: [], names: {} }, sports: [] }
}

/** Índice com mais de 3 dias (a sincronização vem falhando) não mostra selo, para não prometer o que pode ter saído. */
export const MAX_INDEX_AGE_MS = 3 * 24 * 3600 * 1000

/** O índice só vale se a conta está ativa e a atualização é recente. */
export function usableIndex(index: IptvIndex | null | undefined, now: Date): IptvIndex | null {
  if (!index || index.status !== 'active' || now.getTime() - Date.parse(index.updatedAt) > MAX_INDEX_AGE_MS) return null
  return index
}

export type IptvMatcher = (items: IptvQueryItem[]) => string[]

export function createMatcher(rawIndex: IptvIndex | null | undefined, now: Date): IptvMatcher {
  const index = usableIndex(rawIndex, now)
  if (!index) return () => []
  const kinds = {
    movie: { tmdb: new Set(index.movie.tmdb), names: index.movie.names },
    tv: { tmdb: new Set(index.tv.tmdb), names: index.tv.names },
  }
  return (items) =>
    items
      .filter((item) => {
        const kind = kinds[item.mediaType === 'movie' ? 'movie' : 'tv']
        if (item.tmdbId && kind.tmdb.has(item.tmdbId)) return true
        return [item.title, item.originalTitle].some((title) => {
          if (!title) return false
          const { name } = cleanTitle(title)
          const years = Object.hasOwn(kind.names, name) ? kind.names[name] : undefined
          return years?.some((year) => !year || !item.releaseYear || Math.abs(year - item.releaseYear) <= 1) ?? false
        })
      })
      .map((item) => item.id)
}
