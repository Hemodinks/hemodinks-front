import { useEffect, useState } from 'react';
import { CalendarDays, Clock3, PartyPopper } from 'lucide-react';
import { getBrazilPublicHolidays } from '../../services';
import { useClockPreference } from '../clock/ClockPreferenceProvider';
import { CLOCK_TIME_ZONES, clockDateKey, DEFAULT_CLOCK_TIME_ZONE, formatClock, formatClockDate } from '../clock/clockTime';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type Props = {
  /** Para testes. */
  now?: Date;
};

// Contexto do dia abaixo da saudação: data, horário (se o usuário exibe) e o feriado nacional de hoje.
// Data e horário seguem o fuso e o horário de verão escolhidos em Opções.
export function DashboardDayContext({ now: fixedNow }: Props) {
  const preference = useClockPreference();
  const [now, setNow] = useState(() => fixedNow ?? new Date());
  const [holidays, setHolidays] = useState<{ year: number; byDate: Map<string, string> } | null>(null);
  const timeZone = preference?.timeZone ?? DEFAULT_CLOCK_TIME_ZONE;
  const daylightSaving = preference?.daylightSaving ?? false;
  const showTime = preference?.visible ?? false;
  const key = clockDateKey(now, timeZone, daylightSaving);
  const year = Number(key.slice(0, 4));

  // A cada segundo, para virar o minuto e o dia na hora certa com a tela aberta.
  useEffect(() => {
    if (fixedNow) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [fixedNow]);

  // Feriados do ano corrente; falha na consulta só omite a etiqueta.
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => getBrazilPublicHolidays(year))
      .then(list => {
        if (!active || !Array.isArray(list)) return;
        setHolidays({ year, byDate: new Map(list.filter(item => item?.date).map(item => [item.date, item.localName || item.name])) });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [year]);

  const holiday = holidays?.year === year ? holidays.byDate.get(key) : undefined;
  const zone = `horário de ${CLOCK_TIME_ZONES.find(item => item.id === timeZone)?.short ?? 'Brasília'}`;
  const time = formatClock(now, timeZone, daylightSaving);

  return <div className="dashboard-day-context">
    <span className="dashboard-day-date"><CalendarDays size={16} aria-hidden="true" />{capitalize(formatClockDate(now, timeZone, daylightSaving))}</span>
    {showTime && <span className="dashboard-day-time" role="timer" aria-live="off"
      aria-label={`Horário atual: ${time}, ${zone}${daylightSaving ? ', horário de verão' : ''}`}>
      <Clock3 size={16} aria-hidden="true" /><time>{time}</time><small>{zone}{daylightSaving ? ' · verão' : ''}</small>
    </span>}
    {holiday && <span className="dashboard-day-holiday"><PartyPopper size={14} aria-hidden="true" />Feriado: {holiday}</span>}
  </div>;
}
