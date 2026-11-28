import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchIptvIndex, xtreamApiUrl, type FetchJson } from './iptv-sync.ts'

const creds = { server: 'srv.tv/', username: 'ana', password: 's&nha' }
const now = new Date('2026-11-28T12:00:00Z')

function fakeFetch(responses: Record<string, unknown>): FetchJson {
  return async (url) => responses[new URL(url).searchParams.get('action') ?? 'info']
}

test('monta a URL do player_api com http por padrão e codifica a senha', () => {
  assert.equal(xtreamApiUrl(creds, 'get_series'), 'http://srv.tv/player_api.php?username=ana&password=s%26nha&action=get_series')
  assert.equal(xtreamApiUrl({ ...creds, server: 'https://x.tv:8080' }), 'https://x.tv:8080/player_api.php?username=ana&password=s%26nha')
})

test('conta ativa: índice com filmes e séries', async () => {
  const index = await fetchIptvIndex(creds, fakeFetch({
    info: { user_info: { auth: 1, status: 'Active' } },
    get_vod_streams: [{ name: 'Filme', tmdb_id: '7' }],
    get_series: [{ name: 'Série', tmdb_id: 9 }],
    get_live_streams: [{ name: 'ESPN 2 HD' }, { name: 'Globo SP' }],
  }), now)
  assert.equal(index.status, 'active')
  assert.deepEqual(index.movie.tmdb, [7])
  assert.deepEqual(index.tv.tmdb, [9])
  assert.deepEqual(index.sports, ['ESPN 2'])
})

test('falha nos canais ao vivo não derruba o índice', async () => {
  const fetchJson: FetchJson = async (url) => {
    const action = new URL(url).searchParams.get('action')
    if (action === 'get_live_streams') throw new Error('timeout')
    return action ? [] : { user_info: { auth: 1, status: 'Active' } }
  }
  const index = await fetchIptvIndex(creds, fetchJson, now)
  assert.equal(index.status, 'active')
  assert.deepEqual(index.sports, [])
})

test('conta expirada ou recusada: índice inativo, sem baixar o catálogo', async () => {
  let calls = 0
  const fetchJson: FetchJson = async () => {
    calls++
    return { user_info: { auth: 0 } }
  }
  assert.equal((await fetchIptvIndex(creds, fetchJson, now)).status, 'inactive')
  assert.equal(calls, 1)
  const expired = await fetchIptvIndex(creds, fakeFetch({ info: { user_info: { auth: 1, status: 'Expired' } } }), now)
  assert.equal(expired.status, 'inactive')
})

test('resposta estranha do catálogo lança erro (mantém o índice anterior)', async () => {
  await assert.rejects(fetchIptvIndex(creds, fakeFetch({
    info: { user_info: { auth: 1, status: 'Active' } },
    get_vod_streams: { erro: true },
    get_series: [],
  }), now))
})
