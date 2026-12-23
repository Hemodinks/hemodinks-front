import type { DashboardSummary, DashboardSurgeryReadiness, DashboardSurgicalBilling } from '../../types';

// Indicadores do registro de cirurgia. Nulo quando a API não os envia (perfil sem faturamento ou API antiga):
// nesse caso o painel mantém o indicador anterior de pendências financeiras.
export function toSurgicalBilling(summary: DashboardSummary | null | undefined): DashboardSurgicalBilling | null {
  if (summary?.cirurgiasAReceberCount == null || summary.cirurgiasNaoConsolidadasCount == null) return null;
  return {
    naoConsolidadas: summary.cirurgiasNaoConsolidadasCount,
    declinadas: summary.cirurgiasDeclinadasCount ?? 0,
    aReceber: summary.cirurgiasAReceberCount,
    valorAReceber: summary.valorAReceber ?? 0,
    mensal: summary.faturamentoMensal ?? [],
    recursosGlosa: {
      aVencer: summary.glosasPrazoAVencerCount ?? 0,
      vencidos: summary.glosasPrazoVencidoCount ?? 0,
      itens: summary.glosasPrazoRecurso ?? [],
    },
  };
}

// #519: pendências antes da cirurgia. Nulo quando a API não envia (perfil sem acesso ou API antiga).
export function toSurgeryReadiness(summary: DashboardSummary | null | undefined): DashboardSurgeryReadiness | null {
  if (summary?.pendenciasCirurgia == null) return null;
  return {
    total: summary.cirurgiasComPendenciaCount ?? summary.pendenciasCirurgia.length,
    dias: summary.pendenciasCirurgiaDias ?? 7,
    itens: summary.pendenciasCirurgia,
  };
}
