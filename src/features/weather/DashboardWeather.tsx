import { type CSSProperties, useEffect, useState } from 'react';
import {
  AlertTriangle, ChevronRight, Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, CloudSunRain, Droplets, MapPin, Settings2, Sun,
  type LucideIcon,
} from 'lucide-react';
import {
  getClimaAlertas, getClimaCondicaoAtual, getClimaPrevisao, type AlertaClima, type CondicaoAtualClima, type PrevisaoClima, type PrevisaoDia,
} from '../../services';
import { useWeatherPreference } from './WeatherPreferenceProvider';
import { WeatherArt, weatherKind, type WeatherKind } from './WeatherArt';
import { WeatherForecastDialog } from './WeatherForecastDialog';
import { alertShortWindow, headlineAlert, isActive } from './weatherAlerts';
import './weather.css';

type Props = { token: string; onOpenSettings?: () => void };
type Periodo = 'manha' | 'tarde' | 'noite';
type State = { codigo: number; data: PrevisaoClima | null; failed: boolean; at: number };

const CACHE_MS = 15 * 60_000;
const cache = new Map<number, { at: number; data: PrevisaoClima }>();
const alertsCache = new Map<number, { at: number; data: AlertaClima[] }>();
type AlertsState = { codigo: number; data: AlertaClima[] | null };
const nowCache = new Map<number, { at: number; data: CondicaoAtualClima | null }>();
type NowState = { codigo: number; data: CondicaoAtualClima | null };
// Medição mais velha que isso não é "agora": o card volta a mostrar só a previsão.
const NOW_MAX_AGE_MS = 2 * 60 * 60_000;

// Para testes e troca de sessão: descarta previsões e avisos guardados em memória.
export function clearWeatherCache() { cache.clear(); alertsCache.clear(); nowCache.clear(); }
// "Previsão para esta tarde": o número grande é a máxima prevista do período, não a temperatura de agora.
const periodForecastLabels: Record<Periodo, string> = { manha: 'Previsão para esta manhã', tarde: 'Previsão para esta tarde', noite: 'Previsão para esta noite' };

export function currentPeriod(date: Date): Periodo {
  const hour = date.getHours();
  return hour >= 5 && hour < 12 ? 'manha' : hour >= 12 && hour < 18 ? 'tarde' : 'noite';
}

const smallIcons: Record<WeatherKind, LucideIcon> = {
  clear: Sun, partly: CloudSun, cloudy: Cloud, rain: CloudRain, sunrain: CloudSunRain, storm: CloudLightning, fog: CloudFog,
};

const toKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const range = (min: number | null, max: number | null) => min != null && max != null ? `${min}° a ${max}°` : min != null ? `${min}°` : max != null ? `${max}°` : '—';
const hourMinute = (date: Date) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date).replace(':', 'h');
const nowPlace = (item: CondicaoAtualClima) => item.fonte === 'inmet'
  ? `estação ${item.local} do INMET (${item.estacao})`
  : `aeroporto de ${item.local} (${item.estacao})`;
const shortWeekday = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(new Date(year, month - 1, day)).replace('.', '');
};

// Clima ao lado da saudação: previsão oficial do INMET para a cidade escolhida em Opções.
export function DashboardWeather({ token, onOpenSettings }: Props) {
  const preference = useWeatherPreference();
  const codigo = preference?.enabled ? preference.city?.codigo ?? 0 : 0;
  const [state, setState] = useState<State | null>(null);
  const [alertsState, setAlertsState] = useState<AlertsState | null>(null);
  const [nowState, setNowState] = useState<NowState | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Avisos em paralelo; falha aqui não esconde a previsão.
  useEffect(() => {
    if (!codigo) return;
    const hit = alertsCache.get(codigo);
    let active = true;
    Promise.resolve()
      .then(() => hit && Date.now() - hit.at < CACHE_MS ? hit.data : getClimaAlertas(token, codigo))
      .then(data => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        alertsCache.set(codigo, { at: Date.now(), data: list });
        setAlertsState({ codigo, data: list });
      })
      .catch(() => { if (active) setAlertsState({ codigo, data: null }); });
    return () => { active = false; };
  }, [codigo, token]);

  // Temperatura medida agora, em paralelo; sem medição (404) ou com falha, o card mostra só a previsão.
  useEffect(() => {
    if (!codigo) return;
    const hit = nowCache.get(codigo);
    let active = true;
    Promise.resolve()
      .then(() => hit && Date.now() - hit.at < CACHE_MS ? hit.data : getClimaCondicaoAtual(token, codigo))
      .then(data => {
        if (!active) return;
        const valid = data && typeof data.temperatura === 'number' && data.medidoEm ? data : null;
        nowCache.set(codigo, { at: hit?.data === data ? hit.at : Date.now(), data: valid });
        setNowState({ codigo, data: valid });
      })
      .catch(() => { if (active) setNowState({ codigo, data: null }); });
    return () => { active = false; };
  }, [codigo, token]);

  useEffect(() => {
    if (!codigo) return;
    const hit = cache.get(codigo);
    let active = true;
    const request = hit && Date.now() - hit.at < CACHE_MS ? Promise.resolve(hit.data) : getClimaPrevisao(token, codigo);
    void Promise.resolve(request)
      .then(data => {
        if (!active) return;
        const at = hit && hit.data === data ? hit.at : Date.now();
        if (data?.dias?.length) cache.set(codigo, { at, data });
        setState({ codigo, data: data?.dias?.length ? data : null, failed: !data?.dias?.length, at });
      })
      .catch(() => { if (active) setState({ codigo, data: null, failed: true, at: Date.now() }); });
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
  const next = days.slice(todayIndex + 1, todayIndex + 4);
  const alerts = alertsState?.codigo === codigo ? alertsState.data : null;
  const headline = alerts ? headlineAlert(alerts, now) : null;
  const extraAlerts = alerts && headline ? alerts.length - 1 : 0;

  const consulted = hourMinute(new Date(current.at));
  const measured = nowState?.codigo === codigo ? nowState.data : null;
  const measuredAt = measured ? new Date(measured.medidoEm) : null;
  const atual = measured && measuredAt && !Number.isNaN(measuredAt.getTime())
    && now.getTime() - measuredAt.getTime() <= NOW_MAX_AGE_MS ? measured : null;
  const alertDetails = headline
    ? `${headline.severidade}, ${alertShortWindow(headline, now)}${extraAlerts > 0 ? `, mais ${extraAlerts} ${extraAlerts === 1 ? 'aviso' : 'avisos'}` : ''}`
    : '';

  return <aside className="dashboard-weather" aria-label={`Clima em ${place}`}>
    {headline && <button type="button" className={`dashboard-weather-alert is-level-${headline.nivel}`}
      style={{ '--alert-color': headline.cor } as CSSProperties} onClick={() => setDialogOpen(true)}
      aria-label={`${isActive(headline, now) ? 'Alerta' : 'Próximo alerta'}: ${headline.descricao}, ${alertDetails}. Ver detalhes`}>
      <AlertTriangle size={14} aria-hidden="true" />
      {!isActive(headline, now) && <span className="dashboard-weather-alert-next">Próximo:</span>}
      <strong>{headline.descricao}</strong>
      <span className="dashboard-weather-alert-badge">{headline.severidade}</span>
      <small>{alertShortWindow(headline, now)}{extraAlerts > 0 ? ` · +${extraAlerts}` : ''}</small>
      <ChevronRight size={15} aria-hidden="true" />
    </button>}

    <div className="dashboard-weather-body">
      <div className="dashboard-weather-main">
        <WeatherArt kind={kind} night={night} size={68} />
        {atual && measuredAt
          ? <div className="dashboard-weather-temp is-now" title={`Medido às ${hourMinute(measuredAt)} no ${nowPlace(atual)}`}>
            <strong>{`${Math.round(atual.temperatura)}°`}<span>agora</span><span className="sr-only">, medido às {hourMinute(measuredAt)}</span></strong>
            <small>{max != null ? `máx ${max}°` : ''}{max != null && min != null ? ' · ' : ''}{min != null ? `mín ${min}°` : ''}
              {(max != null || min != null) && <span className="sr-only"> previstas</span>}</small>
          </div>
          : <div className="dashboard-weather-temp">
            <strong>{max != null ? `${max}°` : '—'}<span>máx</span>{max != null && <span className="sr-only"> prevista</span>}</strong>
            <small>{min != null ? `mín ${min}°` : ''}</small>
          </div>}
        <div className="dashboard-weather-text">
          <span className="dashboard-weather-place" title={place}><MapPin size={14} aria-hidden="true" /><span>{place}</span></span>
          <p title={resumo}>{resumo}</p>
          <span className="dashboard-weather-meta">
            {period && <span className="dashboard-weather-period">{periodForecastLabels[period.periodo]}</span>}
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
      </ul>}
    </div>

    <div className="dashboard-weather-footer">
      <span>
        {atual && measuredAt && <>Agora: {nowPlace(atual)}, medido às {hourMinute(measuredAt)} · </>}
        Previsão: INMET · consultado às {consulted}
      </span>
      <button type="button" className="dashboard-weather-more" onClick={() => setDialogOpen(true)}>
        Ver previsão completa<ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
    {dialogOpen && <WeatherForecastDialog place={place} forecast={current.data} alerts={alerts} todayKey={todayKey} onClose={() => setDialogOpen(false)} />}
  </aside>;
}
