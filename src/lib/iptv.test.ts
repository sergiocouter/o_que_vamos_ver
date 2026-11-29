import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeIptvSource, iptvSearchUrl } from './iptv.ts'

const source = { server: 'http://srv.tv', username: 'ana', password: 's&nhá' }

function decode(fragment: string) {
  const b64 = fragment.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
}

test('abre a busca do Stream com o título', () => {
  assert.equal(iptvSearchUrl('Slow Horses'), 'https://meu-steam.netlify.app/search?q=Slow+Horses')
})

test('codifica acentos e pontuação e tira espaços das pontas', () => {
  const url = new URL(iptvSearchUrl('  Código: Vingança & cia  '))
  assert.equal(url.pathname, '/search')
  assert.equal(url.searchParams.get('q'), 'Código: Vingança & cia')
})

test('com o provedor da casa, leva a fonte no fragmento (#), que não vai para servidor nenhum', () => {
  const url = new URL(iptvSearchUrl('Duna', source))
  assert.equal(url.searchParams.get('q'), 'Duna')
  assert.ok(!url.search.includes('srv.tv'))
  const fonte = new URLSearchParams(url.hash.slice(1)).get('fonte')!
  assert.match(fonte, /^[A-Za-z0-9_-]+$/)
  assert.deepEqual(decode(fonte), { s: 'http://srv.tv', u: 'ana', p: 's&nhá', n: 'IPTV da casa' })
})

test('formato igual ao do Stream (base64url de JSON, sem padding)', () => {
  assert.equal(encodeIptvSource({ server: 'a', username: 'b', password: 'c' }), Buffer.from('{"s":"a","u":"b","p":"c","n":"IPTV da casa"}').toString('base64url'))
})
