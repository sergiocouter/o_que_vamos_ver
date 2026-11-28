import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildIptvIndex, cleanTitle, createMatcher, inactiveIndex, sportsChannels, usableIndex, type IptvQueryItem } from './iptv.ts'

const now = new Date('2026-11-28T12:00:00Z')

const vod = [
  { name: '+ A Noiva! (2026)', tmdb_id: '1159831' },
  { name: '- Atraídos Pelo Destino (1994)', tmdb_id: 10660 },
  { name: '[L] Duna: Parte Dois (2024) Dublado', tmdb_id: '' },
  { name: 'Sem Ano 4K', tmdb_id: null },
]
const series = [{ name: 'Pantanal', tmdb_id: 158415 }, { name: 'Sr. Errado Dublado', tmdb: 105052 }]

const item = (id: string, o: Partial<IptvQueryItem> = {}): IptvQueryItem => ({ id, mediaType: 'movie', title: id, ...o })

test('cleanTitle tira prefixos, etiquetas, ano e acentos', () => {
  assert.deepEqual(cleanTitle('+ Duna: Parte Dois (2024) [4K] Dublado'), { name: 'duna parte dois', year: 2024 })
  assert.deepEqual(cleanTitle('- Código: Vingança'), { name: 'codigo vinganca', year: undefined })
})

test('casa pelo id do TMDB e separa filme de série', () => {
  const match = createMatcher(buildIptvIndex(vod, series, now), now)
  assert.deepEqual(
    match([
      item('noiva', { tmdbId: 1159831 }),
      item('pantanal-como-filme', { tmdbId: 158415 }),
      item('pantanal', { mediaType: 'tv', tmdbId: 158415 }),
      item('reality', { mediaType: 'reality', tmdbId: 105052 }),
    ]),
    ['noiva', 'pantanal', 'reality'],
  )
})

test('sem id do TMDB no provedor, casa pelo nome exato com ano ±1', () => {
  const match = createMatcher(buildIptvIndex(vod, series, now), now)
  assert.deepEqual(
    match([
      item('duna', { title: 'Duna: Parte Dois', releaseYear: 2024, tmdbId: 1 }),
      item('duna-original', { title: 'Dune 2', originalTitle: 'Duna - Parte Dois', releaseYear: 2025 }),
      item('duna-outro-ano', { title: 'Duna: Parte Dois', releaseYear: 1984 }),
      item('sem-ano', { title: 'Sem Ano', releaseYear: 2001 }),
      item('trecho', { title: 'Traídos pelo Destino' }),
    ]),
    ['duna', 'duna-original', 'sem-ano'],
  )
})

test('conta inativa, índice ausente ou velho: nenhum selo', () => {
  const items = [item('noiva', { tmdbId: 1159831 })]
  assert.deepEqual(createMatcher(inactiveIndex(now), now)(items), [])
  assert.deepEqual(createMatcher(null, now)(items), [])
  const old = buildIptvIndex(vod, series, new Date('2026-11-20T12:00:00Z'))
  assert.deepEqual(createMatcher(old, now)(items), [])
})

test('canais de esporte: agrupa qualidades, ignora o resto e ordena', () => {
  const live = [
    { name: 'SporTV 2 FHD [H265]' }, { name: 'SporTV 2 HD' }, { name: 'SporTV FHD' }, { name: 'SporTV 10 SD' },
    { name: 'Premiere Clubes FHD ²' }, { name: 'ESPN 4 FHD' }, { name: 'CAZÉ TV 01' }, { name: 'GE TV HD' },
    { name: 'RECORD CAMPOS DOS GOYTACAZES HD' }, { name: 'Globo SP HD' }, { name: 'MX: Garage TV HD' }, { name: 42 },
  ]
  assert.deepEqual(sportsChannels(live), ['CAZÉ TV 01', 'ESPN 4', 'GE TV', 'Premiere Clubes', 'SporTV', 'SporTV 2', 'SporTV 10'])
  assert.deepEqual(buildIptvIndex([], [], now, live).sports?.length, 7)
})

test('usableIndex: só conta ativa e recente', () => {
  assert.equal(usableIndex(inactiveIndex(now), now), null)
  assert.equal(usableIndex(buildIptvIndex([], [], new Date('2026-11-20T12:00:00Z')), now), null)
  assert.ok(usableIndex(buildIptvIndex([], [], now), now))
})

test('nome que coincide com propriedade de objeto não quebra', () => {
  const match = createMatcher(buildIptvIndex(vod, series, now), now)
  assert.deepEqual(match([item('x', { title: 'constructor' }), item('y', { title: '__proto__' })]), [])

  const odd = buildIptvIndex([{ name: 'Constructor (2020)' }, { name: 'toString' }], [], now)
  const roundTrip = JSON.parse(JSON.stringify(odd))
  assert.deepEqual(
    createMatcher(roundTrip, now)([item('c', { title: 'Constructor', releaseYear: 2020 }), item('t', { title: 'toString' }), item('v', { title: 'valueOf' })]),
    ['c', 't'],
  )
})
