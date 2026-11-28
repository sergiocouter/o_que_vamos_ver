import type { Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { fetchIptvIndex } from '../lib/iptv-sync.ts'

// Selo "Tem no IPTV": atualiza o índice do catálogo todo dia às 9h UTC (6h em Brasília).
export const config: Config = {
  schedule: '0 9 * * *',
}

const REQUIRED_ENV = ['IPTV_SERVER', 'IPTV_USERNAME', 'IPTV_PASSWORD'] as const

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000) })
  // Sem a URL na mensagem: ela leva usuário e senha.
  if (!response.ok) throw new Error(`O provedor respondeu ${response.status}.`)
  return response.json()
}

export default async function handler() {
  const missing = REQUIRED_ENV.filter((name) => !process.env[name])
  if (missing.length) {
    console.error(`Selo do IPTV não configurado. Faltam as variáveis: ${missing.join(', ')}`)
    return new Response('Selo do IPTV não configurado.', { status: 500 })
  }

  try {
    const index = await fetchIptvIndex(
      { server: process.env.IPTV_SERVER!, username: process.env.IPTV_USERNAME!, password: process.env.IPTV_PASSWORD! },
      fetchJson,
      new Date(),
    )
    await getStore('iptv').setJSON('index', index)
    const summary = `Selo do IPTV: conta ${index.status === 'active' ? 'ativa' : 'inativa'}, ${index.movie.tmdb.length} filmes e ${index.tv.tmdb.length} séries com id do TMDB, ${index.sports?.length ?? 0} canais de esporte.`
    console.log(summary)
    return new Response(summary)
  } catch (error) {
    // Mantém o índice anterior; depois de 3 dias sem atualizar, o selo some sozinho.
    console.error(`Selo do IPTV: falha ao atualizar o catálogo. ${error instanceof Error ? error.message : String(error)}`)
    return new Response('Falha ao atualizar o catálogo do IPTV.', { status: 502 })
  }
}
