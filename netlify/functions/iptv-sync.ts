import type { Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { createClient } from '@supabase/supabase-js'
import { chooseIptvCreds, fetchIptvIndex, type XtreamCreds } from '../lib/iptv-sync.ts'

// Selo "Tem no IPTV": atualiza o índice do catálogo todo dia às 9h UTC (6h em Brasília).
export const config: Config = {
  schedule: '0 9 * * *',
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000) })
  // Sem a URL na mensagem: ela leva usuário e senha.
  if (!response.ok) throw new Error(`O provedor respondeu ${response.status}.`)
  return response.json()
}

/** Provedor salvo no banco (IPTV da casa); null se não der para ler. */
async function savedCreds(): Promise<Partial<XtreamCreds> | null> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await db
    .from('household_iptv')
    .select('server, username, password')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error(`Selo do IPTV: não foi possível ler o provedor salvo. ${error.message}`)
    return null
  }
  return data
}

export default async function handler() {
  const creds = chooseIptvCreds(await savedCreds(), process.env)
  if (!creds) {
    console.error('Selo do IPTV não configurado: sem provedor salvo na casa nem variáveis IPTV_*.')
    return new Response('Selo do IPTV não configurado.', { status: 500 })
  }

  try {
    const index = await fetchIptvIndex(creds, fetchJson, new Date())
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
