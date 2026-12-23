import { get, post, put } from './api';

// #417: modelos de mensagem do WhatsApp da clínica ativa. O envio é feito pelo próprio usuário (link wa.me).
export type MensagensWhatsapp = { preOperatorio: string; posOperatorio: string; lembreteConsulta: string };

export function getMensagensWhatsapp(token: string) {
  return get<MensagensWhatsapp>('/api/mensagens-whatsapp', token);
}

/** Envia sempre os três modelos: vazio volta ao texto padrão da API. */
export function updateMensagensWhatsapp(token: string, mensagens: MensagensWhatsapp) {
  return put<MensagensWhatsapp>('/api/mensagens-whatsapp', mensagens, token);
}

/** Só registra na trilha que o link foi gerado (sem o texto). */
export function registrarWhatsappPaciente(token: string, pacienteId: number) {
  return post<void>(`/api/pacientes/${pacienteId}/whatsapp`, undefined, token);
}
