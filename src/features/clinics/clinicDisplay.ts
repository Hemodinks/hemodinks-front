import type { PlatformClinic } from '../../types';

const DAY_MS = 24 * 60 * 60 * 1000;
export const EXPIRING_SOON_DAYS = 30;

// Datas da API vêm como "aaaa-mm-ddT..."; usa só a data para não deslocar o dia pelo fuso.
function parseDay(value?: string | null) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
}

export function formatDay(value?: string | null) {
  const date = parseDay(value);
  return date ? new Intl.DateTimeFormat('pt-BR').format(date) : '';
}

export type SubscriptionInfo = { status: string; detail: string; alert?: { tone: 'expired' | 'soon'; label: string } };

// Assinatura: status + validade ("Trial até 15/12/2026" / "até 06/01/2027") e aviso de vencida ou vencendo em até 30 dias.
export function subscriptionInfo(clinic: PlatformClinic, today = new Date()): SubscriptionInfo {
  const isTrial = clinic.plano === 'Trial';
  const dateValue = isTrial ? clinic.trialAte : clinic.assinaturaValidaAte;
  const date = parseDay(dateValue);
  const detail = date ? `${isTrial ? 'Trial até' : 'até'} ${formatDay(dateValue)}` : isTrial ? 'Trial sem data' : 'Sem data de validade';
  if (!date || !clinic.ativa) return { status: clinic.assinaturaStatus, detail };
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((date.getTime() - start.getTime()) / DAY_MS);
  if (days < 0) return { status: clinic.assinaturaStatus, detail, alert: { tone: 'expired', label: isTrial ? 'Trial encerrado' : 'Vencida' } };
  if (days <= EXPIRING_SOON_DAYS) {
    return { status: clinic.assinaturaStatus, detail, alert: { tone: 'soon', label: days === 0 ? 'Vence hoje' : days === 1 ? 'Vence amanhã' : `Vence em ${days} dias` } };
  }
  return { status: clinic.assinaturaStatus, detail };
}

export function usersLabel(clinic: PlatformClinic) {
  if (clinic.usuarios == null) return '-';
  return clinic.limiteUsuarios ? `${clinic.usuarios} de ${clinic.limiteUsuarios}` : String(clinic.usuarios);
}

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Busca local (a API devolve a lista inteira de clínicas): nome, identificador ou CNPJ (com ou sem pontuação).
export function matchesClinicSearch(clinic: PlatformClinic, term: string) {
  const query = normalize(term.trim());
  if (!query) return true;
  const digits = query.replace(/\D/g, '');
  return normalize(clinic.nome).includes(query) || clinic.slug.toLowerCase().includes(query)
    || (digits.length >= 3 && (clinic.cnpj ?? '').replace(/\D/g, '').includes(digits));
}
