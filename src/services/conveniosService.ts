import type { Convenio } from '../types';
import { normalizeDisplayText } from '../shared/utils/formatters';
import { get, put } from './api';

export async function getConvenios(token: string) {
  const convenios = await get<Convenio[]>('/api/convenios/', token);

  return convenios.map((convenio) => ({
    ...convenio,
    descricaoConvenio: normalizeDisplayText(convenio.descricaoConvenio),
  }));
}

// #515: só Administrador/SuperAdministrador; nulo remove o prazo do convênio.
export function updateConvenioPrazoRecursoGlosa(token: string, idConvenio: number, prazoRecursoGlosaDias: number | null) {
  return put<Convenio>(`/api/convenios/${idConvenio}/prazo-recurso-glosa`, { prazoRecursoGlosaDias }, token);
}
