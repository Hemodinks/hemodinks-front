import { get } from './api';

// Manchetes de saúde (Agência Brasil e Ministério da Saúde) intermediadas pela API, com cache.
export type NoticiaCategoria = 'cirurgia' | 'ans';
export type NoticiaSaude = {
  titulo: string; link: string; fonte: string; publicadoEm: string; resumo: string | null; categorias: NoticiaCategoria[];
};

export function getNoticiasSaude(token: string) {
  return get<NoticiaSaude[]>('/api/noticias-saude', token);
}
