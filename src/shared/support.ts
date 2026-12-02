export const SUPPORT_EMAIL = 'gmtechsolutions@outlook.com.br';
export const SUPPORT_HOURS = 'Atendimento em horário comercial.';

// Contexto que vai no email ao suporte. Só dados operacionais: nunca CPF, token, email de login, senha ou dado de
// paciente. A pessoa pode acrescentar o que quiser ao escrever, mas o sistema não preenche nada disso.
export type SupportContext = {
  screen: string;
  clinic?: string;
  profile?: string;
  /** Linhas extras já rotuladas, como "Código do erro: …" ou "Evento: nº 12". */
  details?: string[];
};

export function browserName(userAgent: string) {
  if (/Edg\//.test(userAgent)) return 'Edge';
  if (/OPR\//.test(userAgent)) return 'Opera';
  if (/Firefox\//.test(userAgent)) return 'Firefox';
  if (/Chrome\//.test(userAgent)) return 'Chrome';
  if (/Safari\//.test(userAgent)) return 'Safari';
  return 'Outro';
}

function appVersion() {
  return typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__ ? __APP_BUILD_ID__ : 'desconhecida';
}

export function formatSupportDateTime(date = new Date()) {
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

export function buildSupportMailto(context: SupportContext, now = new Date()) {
  const subject = `Suporte HemoDinks — ${context.screen}`;
  const lines = [
    'O que você estava tentando fazer?',
    '',
    '',
    'O que aconteceu?',
    '',
    '',
    '— Informações para o suporte (preenchidas pelo sistema) —',
    `Tela: ${context.screen}`,
    ...(context.clinic ? [`Clínica: ${context.clinic}`] : []),
    ...(context.profile ? [`Perfil: ${context.profile}`] : []),
    ...(context.details ?? []),
    `Data e hora: ${formatSupportDateTime(now)}`,
    `Versão do sistema: ${appVersion()}`,
    `Navegador: ${browserName(typeof navigator === 'undefined' ? '' : navigator.userAgent)}`,
  ];
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Código curto e aleatório para achar o registro do erro na telemetria; não carrega nada do erro em si. */
export function createSupportCode() {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return `ERR-${Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('')}`;
}
