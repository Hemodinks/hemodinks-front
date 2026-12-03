import { useEffect, useState } from 'react';
import {
  Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, CloudSunRain, Droplets, MapPin, Settings2, Sun, type LucideIcon,
} from 'lucide-react';
import { getClimaPrevisao, type PrevisaoClima, type PrevisaoDia } from '../../services';
import { useWeatherPreference } from './WeatherPreferenceProvider';
import { WeatherArt, weatherKind, type WeatherKind } from './WeatherArt';
import './weather.css';

type Props = { token: string; onOpenSettings?: () => void };
type Periodo = 'manha' | 'tarde' | 'noite';
type State = { codigo: number; data: PrevisaoClima | null; failed: boolean };

const CACHE_MS = 15 * 60_000;
const cache = new Map<number, { at: number; data: PrevisaoClima }>();
const periodLabels: Record<Periodo, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };

export function currentPeriod(date: Date): Periodo {
  const hour = date.getHours();
  return hour >= 5 && hour < 12 ? 'manha' : hour >= 12 && hour < 18 ? 'tarde' : 'noite';
}

const smallIcons: Record<WeatherKind, LucideIcon> = {
  clear: Sun, partly: CloudSun, cloudy: Cloud, rain: CloudRain, sunrain: CloudSunRain, storm: CloudLightning, fog: CloudFog,
};

const toKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const range = (min: number | null, max: number | null) => min != null && max != null ? `${min}° a ${max}°` : min != null ? `${min}°` : max != null ? `${max}°` : '—';
const shortWeekday = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(new Date(year, month - 1, day)).replace('.', '');
};

// Clima ao lado da saudação: previsão oficial do INMET para a cidade escolhida em Opções.
export function DashboardWeather({ token, onOpenSettings }: Props) {
  const preference = useWeatherPreference();
  const codigo = preference?.enabled ? preference.city?.codigo ?? 0 : 0;
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    if (!codigo) return;
    const hit = cache.get(codigo);
    let active = true;
    const request = hit && Date.now() - hit.at < CACHE_MS ? Promise.resolve(hit.data) : getClimaPrevisao(token, codigo);
    void Promise.resolve(request)
      .then(data => { if (!active) return; if (data?.dias?.length) cache.set(codigo, { at: Date.now(), data }); setState({ codigo, data: data?.dias?.length ? data : null, failed: !data?.dias?.length }); })
      .catch(() => { if (active) setState({ codigo, data: null, failed: true }); });
    return () => { active = false; };
  }, [codigo, token]);

  if (!preference?.enabled) return null;
  if (!preference.city) {
    return <aside className="dashboard-weather is-empty" aria-label="Clima do dia">
      <span className="dashboard-weather-icon" aria-hidden="true"><CloudSun size={22} /></span>
      <div>
        <strong>Clima do dia</strong>
        <p>Escolha sua cidade para ver a previsão do INMET aqui.</p>
      </div>
      {onOpenSettings && <button type="button" className="primary-action dashboard-weather-link" onClick={onOpenSettings}>
        <Settings2 size={15} aria-hidden="true" />Escolher cidade
      </button>}
    </aside>;
  }

  const place = `${preference.city.nome}, ${preference.city.uf}`;
  const current = state?.codigo === codigo ? state : null;
  if (!current) {
    return <aside className="dashboard-weather is-loading" aria-label={`Clima em ${place}`} aria-busy="true">
      <span className="dashboard-weather-skeleton is-icon" /><span className="dashboard-weather-skeleton" /><span className="dashboard-weather-skeleton is-short" />
    </aside>;
  }
  if (current.failed || !current.data) {
    return <aside className="dashboard-weather is-empty" aria-label={`Clima em ${place}`}>
      <span className="dashboard-weather-icon" aria-hidden="true"><CloudSun size={22} /></span>
      <div><strong>{place}</strong><p>Previsão do tempo indisponível no momento.</p></div>
    </aside>;
  }

  const now = new Date();
  const todayKey = toKey(now);
  const days = current.data.dias;
  const todayIndex = Math.max(0, days.findIndex(day => day.data === todayKey));
  const today: PrevisaoDia = days[todayIndex];
  const periodKey = currentPeriod(now);
  const period = today.periodos.find(item => item.periodo === periodKey) ?? today.periodos[0];
  const night = (period?.periodo ?? periodKey) === 'noite';
  const resumo = period?.resumo || today.resumo;
  const kind = weatherKind(resumo);
  const max = period?.tempMax ?? today.tempMax;
  const min = period?.tempMin ?? today.tempMin;
  const humidityMin = period?.umidadeMin ?? today.umidadeMin;
  const humidityMax = period?.umidadeMax ?? today.umidadeMax;
  const next = days.slice(todayIndex + 1, todayIndex + 3);

  return <aside className="dashboard-weather" aria-label={`Clima em ${place}`}>
    <div className="dashboard-weather-main">
      <WeatherArt kind={kind} night={night} />
      <div className="dashboard-weather-temp">
        <strong>{max != null ? `${max}°` : '—'}</strong>
        <small>{min != null ? `mín ${min}°` : ''}</small>
      </div>
      <div className="dashboard-weather-text">
        <span className="dashboard-weather-place"><MapPin size={13} aria-hidden="true" />{place}</span>
        <p>{resumo}</p>
        <span className="dashboard-weather-meta">
          {period && <span>{periodLabels[period.periodo]}</span>}
          {humidityMin != null && humidityMax != null && <span><Droplets size={12} aria-hidden="true" />{humidityMin}% a {humidityMax}%</span>}
        </span>
      </div>
    </div>
    {next.length > 0 && <ul className="dashboard-weather-next" aria-label="Próximos dias">
      {next.map((day, index) => {
        const NextIcon = smallIcons[weatherKind(day.resumo)];
        return <li key={day.data} title={day.resumo}>
          <span>{index === 0 && days[todayIndex].data === todayKey ? 'Amanhã' : shortWeekday(day.data)}</span>
          <NextIcon size={16} aria-hidden="true" />
          <span className="sr-only">{day.resumo}, </span>
          <strong>{range(day.tempMin, day.tempMax)}</strong>
        </li>;
      })}
      <li className="dashboard-weather-source">Fonte: INMET</li>
    </ul>}
  </aside>;
}
