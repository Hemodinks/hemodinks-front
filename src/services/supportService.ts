import { get, post, upload } from './api';

export type SupportMessageType = 'reclamacao' | 'sugestao' | 'duvida' | 'elogio';

export type SupportMessageInput = {
  tipo: SupportMessageType;
  assunto: string;
  mensagem: string;
  anexos: File[];
};

export type PlatformNotification = {
  id: number;
  tipo: string;
  titulo: string;
  resumo: string;
  clinicaNome?: string | null;
  dataCadastro: string;
  lidaEm?: string | null;
};

export type PlatformNotificationsResult = { naoLidas: number; itens: PlatformNotification[] };

// "Deixe sua mensagem": nome e email vêm da sessão no servidor; o formulário envia só o conteúdo e os anexos.
export function sendSupportMessage(input: SupportMessageInput, token: string) {
  const form = new FormData();
  form.append('tipo', input.tipo);
  form.append('assunto', input.assunto);
  form.append('mensagem', input.mensagem);
  input.anexos.forEach((file) => form.append('anexos', file, file.name));
  return upload<{ message: string; anexos: number }>('/api/suporte/mensagens', form, token);
}

// Somente SuperAdmin (o servidor recusa os demais perfis).
export function getPlatformNotifications(token: string) {
  return get<PlatformNotificationsResult>('/api/platform/notificacoes', token);
}

export function markPlatformNotificationsAsRead(token: string) {
  return post<{ updated: number }>('/api/platform/notificacoes/marcar-lidas', undefined, token);
}
