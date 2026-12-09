import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { useClockPreference } from './ClockPreferenceProvider';
import { CLOCK_TIME_ZONES, formatClock } from './clockTime';

// Horário atual no cabeçalho, ao lado do menu do usuário. Atualiza a cada segundo para virar o minuto na hora certa.
export function TopbarClock() {
  const preference = useClockPreference();
  const [now, setNow] = useState(() => new Date());
  const visible = preference?.visible === true;

  useEffect(() => {
    if (!visible) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [visible]);

  if (!preference || !visible) return null;
  const time = formatClock(now, preference.timeZone, preference.daylightSaving);
  const zone = CLOCK_TIME_ZONES.find(item => item.id === preference.timeZone)?.label ?? '';
  const description = `Horário atual: ${time}, ${zone}${preference.daylightSaving ? ', horário de verão' : ''}`;
  return <span className="topbar-info-panel topbar-clock" role="timer" aria-live="off" aria-label={description} title={description}>
    <Clock3 size={17} aria-hidden="true" />
    <time className="topbar-clock-time">{time}</time>
  </span>;
}
