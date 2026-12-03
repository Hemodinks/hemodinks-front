import { useId } from 'react';

export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'rain' | 'sunrain' | 'storm' | 'fog';

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Tipo de clima pelo texto do INMET (ele não publica um código estável documentado).
export function weatherKind(resumo: string): WeatherKind {
  const text = normalize(resumo);
  if (text.includes('trovo')) return 'storm';
  if (/chuv|garoa|pancad/.test(text)) return /sol|claro|poucas nuvens/.test(text) ? 'sunrain' : 'rain';
  if (/nevoeiro|neblina|nevoa/.test(text)) return 'fog';
  if (/poucas nuvens|entre nuvens|parcial|variavel/.test(text)) return 'partly';
  if (/encoberto|nublado|nuvens/.test(text)) return 'cloudy';
  if (/claro|sol|limpo/.test(text)) return 'clear';
  return 'partly';
}

const CLOUD = 'M18 46h28a10 10 0 0 0 0-20 13 13 0 0 0-25-3 9 9 0 0 0-3 23z';

// Ilustração animada do clima (SVG + CSS). Decorativa: o texto ao lado já descreve o tempo.
export function WeatherArt({ kind, night, size = 72 }: { kind: WeatherKind; night: boolean; size?: number }) {
  const id = useId().replace(/:/g, '');
  const sky = kind === 'clear' || kind === 'partly' || kind === 'sunrain';
  const cloudy = kind !== 'clear';
  const wet = kind === 'rain' || kind === 'sunrain' || kind === 'storm';

  return <svg className={`weather-art is-${kind}${night ? ' is-night' : ''}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`${id}-sun`} cx="40%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#fff3b0" /><stop offset="55%" stopColor="#fbbf24" /><stop offset="100%" stopColor="#f59e0b" />
      </radialGradient>
      <radialGradient id={`${id}-moon`} cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#fffbe8" /><stop offset="100%" stopColor="#d7dcef" />
      </radialGradient>
      <linearGradient id={`${id}-cloud`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#d5deeb" />
      </linearGradient>
      <linearGradient id={`${id}-cloud-dark`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#c9d3e1" /><stop offset="100%" stopColor="#8f9db3" />
      </linearGradient>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#1e293b" floodOpacity=".22" />
      </filter>
    </defs>

    {sky && !night && <g className="weather-art-sun" transform={kind === 'clear' ? 'translate(-8 6)' : undefined}>
      <g className="weather-art-rays" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, index) => <line key={index} x1="42" y1="5" x2="42" y2="9" transform={`rotate(${index * 45} 42 20)`} />)}
      </g>
      <circle cx="42" cy="20" r="9.5" fill={`url(#${id}-sun)`} />
    </g>}
    {sky && night && <path className="weather-art-moon" transform={kind === 'clear' ? 'translate(-8 6)' : undefined}
      d="M47 27a11 11 0 1 1-9-17 9 9 0 0 0 9 17z" fill={`url(#${id}-moon)`} filter={`url(#${id}-shadow)`} />}

    {(kind === 'cloudy' || kind === 'rain' || kind === 'storm') && <path className="weather-art-cloud is-back" d={CLOUD}
      transform="translate(8 -9) scale(.78)" fill={`url(#${id}-${kind === 'cloudy' ? 'cloud' : 'cloud-dark'})`} opacity=".9" />}
    {cloudy && kind !== 'fog' && <path className="weather-art-cloud" d={CLOUD} transform={sky ? 'translate(-6 2)' : 'translate(-3 0)'}
      fill={`url(#${id}-${kind === 'storm' ? 'cloud-dark' : 'cloud'})`} filter={`url(#${id}-shadow)`} />}

    {wet && <g className="weather-art-rain" stroke="#3b82f6" strokeWidth="2.2" strokeLinecap="round">
      {[[18, 0], [27, .35], [36, .7], [45, .2]].map(([x, delay]) => <line key={x} x1={x} y1="50" x2={x - 2} y2="56" style={{ animationDelay: `${delay}s` }} />)}
    </g>}
    {kind === 'storm' && <path className="weather-art-bolt" d="M33 44l-6 10h5l-3 8 9-12h-5l4-6z" fill="#facc15" stroke="#f59e0b" strokeWidth=".8" strokeLinejoin="round" />}

    {kind === 'fog' && <>
      <path className="weather-art-cloud" d={CLOUD} transform="translate(-3 -6)" fill={`url(#${id}-cloud)`} filter={`url(#${id}-shadow)`} />
      <g className="weather-art-fog" stroke="#9aa8bd" strokeWidth="2.6" strokeLinecap="round">
        <line x1="12" y1="46" x2="44" y2="46" /><line x1="20" y1="52" x2="52" y2="52" /><line x1="10" y1="58" x2="38" y2="58" />
      </g>
    </>}
  </svg>;
}
