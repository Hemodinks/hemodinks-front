import { type CSSProperties, useId } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Droplets, MapPin, Wind, X } from 'lucide-react';
import type { AlertaClima, PrevisaoClima } from '../../services';
import { Modal } from '../../shared/components/Modal';
import { IconButton } from '../../shared/components/ui';
import { WeatherArt, weatherKind } from './WeatherArt';
import { alertTiming, alertWindow, isActive } from './weatherAlerts';

type Periodo = 'manha' | 'tarde' | 'noite';
type Props = { place: string; forecast: PrevisaoClima; alerts: AlertaClima[] | null; todayKey: string; onClose: () => void };

const periodLabels: Record<Periodo, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
const fromKey = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const temp = (value: number | null) => value != null ? `${value}°` : '—';

// Previsão completa: avisos do INMET (com duração), hoje por período e os próximos dias.
export function WeatherForecastDialog({ place, forecast, alerts, todayKey, onClose }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const now = new Date();
  const days = forecast.dias;
  const todayIndex = Math.max(0, days.findIndex(day => day.data === todayKey));
  const today = days[todayIndex];
  const upcoming = days.slice(todayIndex + 1);
  const temps = days.flatMap(day => [day.tempMin, day.tempMax]).filter((value): value is number => value != null);
  const low = Math.min(...temps);
  const high = Math.max(...temps);
  const span = Math.max(1, high - low);

  return createPortal(<Modal titleId={titleId} descriptionId={descriptionId} className="weather-dialog" backdropClassName="weather-dialog-backdrop" onClose={onClose}>
    <header className="weather-dialog-heading">
      <div>
        <span className="weather-dialog-eyebrow"><MapPin size={13} aria-hidden="true" />{place}</span>
        <h2 id={titleId}>Previsão do tempo</h2>
        <p id={descriptionId}>Previsão e avisos oficiais do INMET para os próximos dias.</p>
      </div>
      <IconButton label="Fechar previsão do tempo" tone="muted" className="weather-dialog-close" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </IconButton>
    </header>

    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="weather-dialog-body" role="region" aria-label="Detalhes da previsão" tabIndex={0}>
      <section aria-labelledby={`${titleId}-alerts`}>
        <h3 id={`${titleId}-alerts`}>Avisos meteorológicos</h3>
        {alerts === null ? <p className="weather-dialog-muted">Não foi possível consultar os avisos agora.</p>
          : alerts.length === 0 ? <p className="weather-dialog-muted">Nenhum aviso do INMET para esta cidade nos próximos dias.</p>
          : <ul className="weather-alert-list">
            {alerts.map(alert => <li key={alert.id} className={`weather-alert is-level-${alert.nivel}`} style={{ '--alert-color': alert.cor } as CSSProperties}>
              <div className="weather-alert-head">
                <AlertTriangle size={18} aria-hidden="true" />
                <strong>{alert.descricao}</strong>
                <span className="weather-alert-badge">{alert.severidade}</span>
                {isActive(alert, now) && <span className="weather-alert-now">Em vigor</span>}
              </div>
              <p className="weather-alert-window"><span>{alertWindow(alert, now)}</span><span>{alertTiming(alert, now)}</span></p>
              {(alert.riscos.length > 0 || alert.instrucoes.length > 0) && <details>
                <summary>Riscos e orientações</summary>
                {alert.riscos.length > 0 && <><h4>Riscos</h4><ul>{alert.riscos.map(item => <li key={item}>{item}</li>)}</ul></>}
                {alert.instrucoes.length > 0 && <><h4>O que fazer</h4><ul>{alert.instrucoes.map(item => <li key={item}>{item}</li>)}</ul></>}
              </details>}
            </li>)}
          </ul>}
      </section>

      {today.periodos.length > 0 && <section aria-labelledby={`${titleId}-today`}>
        <h3 id={`${titleId}-today`}>Hoje</h3>
        <ul className="weather-periods">
          {today.periodos.map(period => <li key={period.periodo}>
            <span className="weather-periods-label">{periodLabels[period.periodo]}</span>
            <WeatherArt kind={weatherKind(period.resumo)} night={period.periodo === 'noite'} size={52} />
            <strong>{temp(period.tempMax)} <small>/ {temp(period.tempMin)}</small></strong>
            <p>{period.resumo}</p>
            <span className="weather-periods-meta">
              {period.umidadeMin != null && period.umidadeMax != null && <span><Droplets size={12} aria-hidden="true" />{period.umidadeMin}–{period.umidadeMax}%</span>}
              {period.ventoIntensidade && <span><Wind size={12} aria-hidden="true" />{period.ventoIntensidade}{period.ventoDirecao ? ` (${period.ventoDirecao})` : ''}</span>}
            </span>
          </li>)}
        </ul>
      </section>}

      {upcoming.length > 0 && <section aria-labelledby={`${titleId}-days`}>
        <h3 id={`${titleId}-days`}>Próximos dias</h3>
        <ul className="weather-days">
          {upcoming.map(day => {
            const min = day.tempMin ?? day.tempMax ?? low;
            const max = day.tempMax ?? day.tempMin ?? high;
            return <li key={day.data}>
              <span className="weather-days-name">{capitalize(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'numeric' }).format(fromKey(day.data)))}</span>
              <WeatherArt kind={weatherKind(day.resumo)} night={false} size={36} />
              <span className="weather-days-summary">{day.resumo}</span>
              <span className="weather-days-range" aria-label={`Mínima ${temp(day.tempMin)}, máxima ${temp(day.tempMax)}`}>
                <span>{temp(day.tempMin)}</span>
                <span className="weather-days-bar" aria-hidden="true">
                  <span style={{ left: `${((min - low) / span) * 100}%`, right: `${100 - ((max - low) / span) * 100}%` }} />
                </span>
                <span>{temp(day.tempMax)}</span>
              </span>
            </li>;
          })}
        </ul>
      </section>}
    </div>

    <footer className="weather-dialog-footer">
      Fonte: INMET (Instituto Nacional de Meteorologia). Em emergências, Defesa Civil 199 e Bombeiros 193.
    </footer>
  </Modal>, document.body);
}
