// "Assistir no IPTV": abre o app Stream (projeto separado) já buscando o título.
// Com o provedor da casa, o link leva a fonte em `#fonte=` para o Stream cadastrá-la sozinho no
// aparelho (quem é da casa não precisa configurar nada). O fragmento (#) não vai para servidor nenhum.

export const IPTV_APP_URL = 'https://meu-steam.netlify.app'

export interface IptvSource {
  server: string
  username: string
  password: string
}

/** Nome com que a fonte aparece no Stream. */
const SOURCE_NAME = 'IPTV da casa'

/** base64url de {"s","u","p","n"} — o formato que o Stream lê (src/core/sharedSource.ts de lá). */
export function encodeIptvSource({ server, username, password }: IptvSource): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ s: server, u: username, p: password, n: SOURCE_NAME }))
  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function iptvSearchUrl(title: string, source?: IptvSource | null): string {
  const url = new URL('/search', IPTV_APP_URL)
  url.searchParams.set('q', title.trim())
  if (source) url.hash = `fonte=${encodeIptvSource(source)}`
  return url.toString()
}
