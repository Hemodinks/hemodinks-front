import type { AlertaClima } from '../../services';

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const time = (date: Date) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date).replace(':', 'h');

export const isActive = (alert: AlertaClima, now: Date) => Date.parse(alert.inicio) <= now.getTime() && now.getTime() < Date.parse(alert.fim);

const SOON_MS = 24 * 3_600_000;

// O que vai no cartão: o mais grave em vigor, a não ser que um mais grave comece nas próximas 24 h (ex.: alerta vermelho
// amanhã com um amarelo em vigor hoje); sem nenhum em vigor, o próximo a começar.
export function headlineAlert(alerts: AlertaClima[], now: Date): AlertaClima | null {
  const active = alerts.filter(alert => isActive(alert, now)).sort((a, b) => b.nivel - a.nivel || Date.parse(a.fim) - Date.parse(b.fim));
  const upcoming = alerts.filter(alert => Date.parse(alert.inicio) > now.getTime())
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio) || b.nivel - a.nivel);
  if (!active.length) return upcoming[0] ?? null;
  const soonWorse = upcoming.filter(alert => Date.parse(alert.inicio) - now.getTime() <= SOON_MS && alert.nivel > active[0].nivel)
    .sort((a, b) => b.nivel - a.nivel || Date.parse(a.inicio) - Date.parse(b.inicio))[0];
  return soonWorse ?? active[0];
}

// "hoje", "amanhã" ou "sex., 5/12".
export function dayLabel(date: Date, now: Date) {
  if (sameDay(date, now)) return 'hoje';
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (sameDay(date, tomorrow)) return 'amanhã';
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric' }).format(date);
}

// Janela do aviso: "hoje, 09h13 – 23h59" ou "hoje 09h13 – amanhã 09h00".
export function alertWindow(alert: AlertaClima, now: Date) {
  const start = new Date(alert.inicio);
  const end = new Date(alert.fim);
  return sameDay(start, end)
    ? `${dayLabel(start, now)}, ${time(start)} – ${time(end)}`
    : `${dayLabel(start, now)} ${time(start)} – ${dayLabel(end, now)} ${time(end)}`;
}

export function formatDuration(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days) return hours ? `${days}d ${hours}h` : `${days} ${days === 1 ? 'dia' : 'dias'}`;
  if (hours) return rest ? `${hours}h ${rest}min` : `${hours}h`;
  return `${rest}min`;
}

// Situação do aviso em relação a agora: "termina em 7h 20min", "começa em 2h" ou "duração de 15h".
export function alertTiming(alert: AlertaClima, now: Date) {
  const start = Date.parse(alert.inicio);
  const end = Date.parse(alert.fim);
  if (now.getTime() < start) return `começa em ${formatDuration(start - now.getTime())} · dura ${formatDuration(end - start)}`;
  return `termina em ${formatDuration(end - now.getTime())}`;
}

// Resumo curto para o cartão: "até 23h59" (em vigor) ou "amanhã, 00h00 – 23h59" (próximo).
export function alertShortWindow(alert: AlertaClima, now: Date) {
  if (isActive(alert, now)) {
    const end = new Date(alert.fim);
    return sameDay(end, now) ? `até ${time(end)}` : `até ${dayLabel(end, now)} ${time(end)}`;
  }
  return alertWindow(alert, now);
}
