import { useState } from 'react'
import { Play, Radio, Shuffle, Trophy } from 'lucide-react'
import { iptvSearchUrl, type IptvSource } from '../lib/iptv'
import { pickAnother } from '../lib/pickAnother'

/** Card "Ao vivo no IPTV": um canal de esporte sorteado do provedor; abre o Stream já buscando o canal. */
export function SportsPick({ channels, source }: { channels: string[]; source?: IptvSource | null }) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * channels.length))
  const channel = channels[Math.min(index, channels.length - 1)]
  if (!channel) return null

  return (
    <article className="insight-card main-insight sports-insight">
      <div>
        <span className="insight-icon"><Radio size={19} /></span>
        <span className="eyebrow light">AO VIVO NO IPTV</span>
        <h2>{channel}</h2>
        <p>Um canal de esporte sorteado pra hoje. Bora ver o que está passando?</p>
        <div className="sports-actions">
          <a href={iptvSearchUrl(channel, source)} target="_blank" rel="noopener noreferrer">Assistir agora <Play size={15} /></a>
          {channels.length > 1 && (
            <button type="button" onClick={() => setIndex((current) => pickAnother(channels.length, current))}>
              <Shuffle size={14} /> Outro canal
            </button>
          )}
        </div>
      </div>
      <div className="insight-art"><span className="art-disc" /><Trophy size={50} /></div>
    </article>
  )
}
