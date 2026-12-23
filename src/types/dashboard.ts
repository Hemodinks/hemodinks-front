export type DashboardSummary = {
  usersCount: number;
  activeUsersCount: number;
  pacientesCount: number;
  activePatientsCount: number;
  pendingPaymentsCount: number;
  patientFilesCount: number;
  upcomingEventsCount: number;
  unreadObservationCount?: number;
  unreadAgendaNotificationCount?: number;
  // Registro de cirurgia (API recente). Nulos para perfis sem faturamento; ausentes em APIs antigas.
  cirurgiasNaoConsolidadasCount?: number | null;
  /** Paciente desistiu antes da consolidação (status Declinada); fora de "não consolidadas". */
  cirurgiasDeclinadasCount?: number | null;
  cirurgiasAReceberCount?: number | null;
  valorAReceber?: number | null;
  faturamentoMensal?: DashboardMonthlyBilling[] | null;
  // #515: recursos de glosa em aberto vencidos ou vencendo em até 7 dias (nulos sem faturamento).
  glosasPrazoAVencerCount?: number | null;
  glosasPrazoVencidoCount?: number | null;
  glosasPrazoRecurso?: DashboardGlosaPrazo[] | null;
  // #519: cirurgias da agenda nos próximos dias sem guia, OPME ou documento (nulos sem acesso).
  cirurgiasComPendenciaCount?: number | null;
  pendenciasCirurgiaDias?: number | null;
  pendenciasCirurgia?: DashboardPendenciaCirurgia[] | null;
};

export type DashboardPendenciaTipo = 'Guia' | 'Opme' | 'Documento';

export type DashboardPendenciaCirurgia = {
  eventId: number;
  pacienteId: number;
  nomePaciente: string;
  /** Início do evento (UTC) ou, em dia inteiro, a data civil à meia-noite sem fuso. */
  dataCirurgia: string;
  diaInteiro: boolean;
  pendencias: DashboardPendenciaTipo[];
};

export type DashboardSurgeryReadiness = { total: number; dias: number; itens: DashboardPendenciaCirurgia[] };

export type DashboardGlosaPrazo = {
  pacienteId: number;
  nomePaciente: string;
  convenio?: string | null;
  valorGlosa?: number | null;
  /** yyyy-MM-dd */
  prazoRecursoGlosa: string;
  vencido: boolean;
};

export type DashboardMonthlyBilling = {
  ano: number;
  mes: number;
  cirurgias: number;
  faturado: number;
  recebido: number;
};

export type DashboardSurgicalBilling = {
  naoConsolidadas: number;
  declinadas: number;
  aReceber: number;
  valorAReceber: number;
  mensal: DashboardMonthlyBilling[];
  recursosGlosa: { aVencer: number; vencidos: number; itens: DashboardGlosaPrazo[] };
};

export type DashboardNotification = {
  id: number;
  tipo: string;
  titulo: string;
  mensagem: string;
  pacienteId: number;
  eventId?: number | null;
  observacaoId?: number | null;
  nomePaciente: string;
  medico?: string | null;
  procedimento?: string | null;
  autor?: string | null;
  data?: string | null;
  allDayStartDate?: string | null;
  allDayEndDate?: string | null;
  dataLeitura?: string | null;
};
