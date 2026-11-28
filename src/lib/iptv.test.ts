import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iptvSearchUrl } from './iptv.ts'

test('abre a busca do Stream com o título', () => {
  assert.equal(iptvSearchUrl('Slow Horses'), 'https://meu-steam.netlify.app/search?q=Slow+Horses')
})

test('codifica acentos e pontuação e tira espaços das pontas', () => {
  const url = new URL(iptvSearchUrl('  Código: Vingança & cia  '))
  assert.equal(url.pathname, '/search')
  assert.equal(url.searchParams.get('q'), 'Código: Vingança & cia')
})
