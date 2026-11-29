// Baixa o catálogo do provedor Xtream e monta o índice do selo "Tem no IPTV".
// As URLs levam usuário e senha: nunca registrar URL nem corpo de resposta em log.

import { buildIptvIndex, inactiveIndex, type IptvIndex, type RawXtreamItem } from './iptv.ts'

export interface XtreamCreds {
  server: string
  username: string
  password: string
}

export type FetchJson = (url: string) => Promise<unknown>

/**
 * Provedor usado pela atualização: o salvo no banco (IPTV da casa, o mais recente) e, sem ele,
 * as variáveis IPTV_SERVER / IPTV_USERNAME / IPTV_PASSWORD.
 */
export function chooseIptvCreds(
  saved: Partial<XtreamCreds> | null | undefined,
  env: Record<string, string | undefined>,
): XtreamCreds | null {
  if (saved?.server && saved.username && saved.password) {
    return { server: saved.server, username: saved.username, password: saved.password }
  }
  const { IPTV_SERVER: server, IPTV_USERNAME: username, IPTV_PASSWORD: password } = env
  return server && username && password ? { server, username, password } : null
}

export function xtreamApiUrl({ server, username, password }: XtreamCreds, action?: string): string {
  const base = (/^https?:\/\//i.test(server) ? server : `http://${server}`).replace(/\/+$/, '')
  const url = new URL(`${base}/player_api.php`)
  url.searchParams.set('username', username)
  url.searchParams.set('password', password)
  if (action) url.searchParams.set('action', action)
  return url.toString()
}

function isActive(info: unknown): boolean {
  const user = (info as { user_info?: { auth?: unknown; status?: unknown } } | null)?.user_info
  return Number(user?.auth) === 1 && user?.status === 'Active'
}

/** Conta recusada ou expirada vira índice inativo (some o selo); falha de rede lança erro. */
export async function fetchIptvIndex(creds: XtreamCreds, fetchJson: FetchJson, now: Date): Promise<IptvIndex> {
  if (!isActive(await fetchJson(xtreamApiUrl(creds)))) return inactiveIndex(now)
  const [vod, series, live] = await Promise.all([
    fetchJson(xtreamApiUrl(creds, 'get_vod_streams')),
    fetchJson(xtreamApiUrl(creds, 'get_series')),
    // Canais ao vivo só alimentam o card de esporte: se falhar, segue sem ele.
    fetchJson(xtreamApiUrl(creds, 'get_live_streams')).catch(() => []),
  ])
  if (!Array.isArray(vod) || !Array.isArray(series)) throw new Error('O provedor não devolveu as listas de filmes e séries.')
  return buildIptvIndex(vod as RawXtreamItem[], series as RawXtreamItem[], now, Array.isArray(live) ? (live as RawXtreamItem[]) : [])
}
