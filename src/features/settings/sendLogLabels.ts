import type { RegistroEnvioItem } from '../../services';
import type { ClockTimeZone } from '../clock/clockTime';

// Textos do log de envios (Opções → Envios), usados na tela e na exportação.
export const CANAIS: Record<string, string> = {
  email: 'E-mail', notificacao: 'Aviso no sistema', push: 'Push', whatsapp: 'WhatsApp',
};
export const TIPOS: Record<string, string> = {
  'primeiro-acesso': 'Convite de primeiro acesso',
  'recuperacao-senha': 'Recuperação de senha',
  'troca-email': 'Confirmação de troca de e-mail',
  suporte: 'Mensagem ao suporte',
  'evento-agenda': 'E-mail de evento da agenda',
  'aviso-agenda': 'Aviso da agenda',
  'link-whatsapp': 'Link do WhatsApp gerado',
};
export const SITUACOES: Record<string, string> = {
  enviado: 'Enviado', enfileirado: 'Na fila', falha: 'Falhou', cancelado: 'Cancelado',
};
// Códigos curtos gravados pela API; a mensagem de erro do provedor nunca chega ao front.
export const MOTIVOS: Record<string, string> = {
  'provedor-indisponivel': 'Serviço de e-mail indisponível',
  'tentativas-esgotadas': 'Tentativas de envio esgotadas',
  'destinatario-indisponivel': 'Destinatário inativo ou sem e-mail válido',
  'remetente-sem-permissao': 'Quem enviou perdeu a permissão',
  'evento-indisponivel': 'Evento excluído ou indisponível',
};

export function remetenteLabel(item: RegistroEnvioItem) {
  return item.remetenteNome ?? (item.remetenteUsuarioId ? `Usuário #${item.remetenteUsuarioId}` : 'Sistema');
}

export function destinatarioLabel(item: RegistroEnvioItem) {
  return item.destinatarioNome ?? (item.destinatarioUsuarioId ? `Usuário #${item.destinatarioUsuarioId}` : '—');
}

// Só o link do WhatsApp é "gerado": o envio em si é feito pelo próprio usuário no aplicativo dele.
export function situacaoLabel(item: RegistroEnvioItem) {
  if (item.canal === 'whatsapp' && item.status === 'enviado') return 'Link gerado';
  return SITUACOES[item.status] ?? item.status;
}

export function motivoLabel(item: RegistroEnvioItem) {
  return item.motivoFalha ? MOTIVOS[item.motivoFalha] ?? 'Motivo não informado' : '';
}

// Datas no fuso escolhido em Opções → Relógio (com a chave manual de horário de verão).
export function formatSendLogDate(iso: string | null, timeZone?: ClockTimeZone, daylightSaving = false) {
  if (!iso) return '—';
  const date = new Date(iso.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) return '—';
  const shifted = new Date(date.getTime() + (daylightSaving ? 3_600_000 : 0));
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', ...(timeZone ? { timeZone } : {}) }).format(shifted);
}

export function canResend(item: RegistroEnvioItem) {
  return item.tipo === 'primeiro-acesso' && item.status === 'falha' && item.destinatarioUsuarioId != null;
}
