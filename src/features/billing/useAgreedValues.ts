import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPagoXCombinado, type ModeloCalculo } from '../../services';
import { queryKeys } from '../../shared/queryKeys';
import type { AuthSession } from '../../types';
import { canViewAgreedValues, isPagoXCombinado, type AgreedValueMap } from './agreedValue';

const EMPTY: AgreedValueMap = new Map();

// #541: uma consulta por modelo, cruzada pelo paciente com os registros já carregados em cada tela.
export function useAgreedValues(session: AuthSession, modelo: ModeloCalculo | '' = '') {
  const allowed = canViewAgreedValues(session.user.perfilId);
  const query = useQuery({
    queryKey: queryKeys.pagoXCombinado(session.token, { modelo }),
    queryFn: () => getPagoXCombinado(session.token, { modelo }),
    enabled: allowed,
    staleTime: 30 * 1000,
  });
  const report = isPagoXCombinado(query.data) ? query.data : null;
  const byPatient = useMemo<AgreedValueMap>(
    () => report ? new Map(report.itens.map((item) => [item.pacienteId, item])) : EMPTY, [report]);
  return {
    allowed,
    report,
    byPatient,
    isPending: allowed && query.isPending,
    isFetching: allowed && query.isFetching,
    failed: allowed && !query.isPending && !report,
    refetch: () => { if (allowed) void query.refetch(); },
  };
}

export type AgreedValues = ReturnType<typeof useAgreedValues>;
