import { get } from './api';

// Manchetes de saúde intermediadas pela API, com cache: fontes públicas (Agência Brasil e Ministério da Saúde)
// e Google Notícias (locais pela cidade do Clima e busca por termo).
export type NoticiaCategoria = 'cirurgia' | 'ans';
export type NoticiaSaude = {
  titulo: string; link: string; fonte: string; publicadoEm: string; resumo: string | null; categorias: NoticiaCategoria[];
};
export type NoticiasGoogleBusca = { cidade?: string | null; uf?: string | null; termo?: string | null };

export function getNoticiasSaude(token: string) {
  return get<NoticiaSaude[]>('/api/noticias-saude', token);
}

export function getNoticiasGoogle(token: string, busca: NoticiasGoogleBusca) {
  const params = new URLSearchParams();
  if (busca.cidade && busca.uf) { params.set('cidade', busca.cidade); params.set('uf', busca.uf); }
  if (busca.termo) params.set('q', busca.termo);
  const query = params.toString();
  return get<NoticiaSaude[]>(`/api/noticias-saude/google${query ? `?${query}` : ''}`, token);
}
