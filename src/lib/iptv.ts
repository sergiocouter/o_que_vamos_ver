// "Assistir no IPTV": abre o app Stream (projeto separado) já buscando o título.
// A fonte IPTV e o catálogo ficam só no aparelho, dentro do Stream; aqui é apenas um link.

export const IPTV_APP_URL = 'https://meu-steam.netlify.app'

export function iptvSearchUrl(title: string): string {
  const url = new URL('/search', IPTV_APP_URL)
  url.searchParams.set('q', title.trim())
  return url.toString()
}
