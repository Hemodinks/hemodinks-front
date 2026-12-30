import type { AuthSession } from '../../types';
import { loadBillingPatients } from './billingPageUtils';
import type { BillingFilters } from './billingUtils';

/** Cirurgias do histórico: a mesma chave serve às abas Histórico e Extrato. */
export function billingHistoryQuery(session: AuthSession, isMedical: boolean, tipoCirurgia: BillingFilters['tipoCirurgia'] = '', statusCirurgia: BillingFilters['statusCirurgia'] = '') {
  return {
    queryKey: ['billingRecords', session.token, '', '', '', '', '', '', tipoCirurgia, statusCirurgia, isMedical ? session.user.id : 'all'],
    queryFn: () => loadBillingPatients(session.token, {
      tipoCirurgia, statusCirurgia, search: '', medico: '', convenio: '', procedimento: '', competenciaInicio: '', competenciaFinal: '',
    }),
    staleTime: 30 * 1000,
  };
}
