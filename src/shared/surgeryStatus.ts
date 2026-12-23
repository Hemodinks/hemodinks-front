export type StatusCirurgia = 'Consolidada' | 'NaoConsolidada' | 'Declinada';

export const SURGERY_STATUS_OPTIONS = [
  { value: 'Consolidada', label: 'Consolidada', filterLabel: 'Consolidadas' },
  { value: 'NaoConsolidada', label: 'Não consolidada', filterLabel: 'Não consolidadas' },
  { value: 'Declinada', label: 'Declinada', filterLabel: 'Declinadas' },
] as const;

// Por que a cirurgia não aconteceu ("Paciente desistiu"). Catálogo fixo da API; só "Outro" leva uma descrição curta.
export type MotivoDeclinio = 'DesistenciaPaciente' | 'SemAutorizacaoConvenio' | 'Obito' | 'Outro';

export const MOTIVO_DECLINIO_OPTIONS: ReadonlyArray<{ value: MotivoDeclinio; label: string }> = [
  { value: 'DesistenciaPaciente', label: 'Desistência do paciente' },
  { value: 'SemAutorizacaoConvenio', label: 'Sem autorização do convênio' },
  { value: 'Obito', label: 'Óbito' },
  { value: 'Outro', label: 'Outro motivo' },
];

export const MAX_DESCRICAO_MOTIVO_DECLINIO = 500;

export function getMotivoDeclinioLabel(value?: MotivoDeclinio | null): string {
  return MOTIVO_DECLINIO_OPTIONS.find((option) => option.value === value)?.label ?? '';
}

type SurgeryStatusRecord = {
  motivoDeclinio?: MotivoDeclinio | null;
  descricaoMotivoDeclinio?: string | null;
  statusCirurgia?: StatusCirurgia | null;
  dataAtendimento?: string | null;
  dataDeclinio?: string | null;
};

// Mesma regra da API: data da consolidação → Consolidada; sem ela, data do declínio → Declinada; senão Não consolidada.
export function deriveSurgeryStatus(dataConsolidacao?: string | null, dataDeclinio?: string | null): StatusCirurgia {
  if (dataConsolidacao?.trim()) return 'Consolidada';
  return dataDeclinio?.trim() ? 'Declinada' : 'NaoConsolidada';
}

// A API é a fonte do status; a derivação só cobre respostas anteriores ao campo.
export function getSurgeryStatus(record: SurgeryStatusRecord): StatusCirurgia {
  return record.statusCirurgia ?? deriveSurgeryStatus(record.dataAtendimento, record.dataDeclinio);
}

export function getSurgeryStatusLabel(value: StatusCirurgia): string {
  return SURGERY_STATUS_OPTIONS.find((option) => option.value === value)?.label ?? 'Não consolidada';
}

export function matchesSurgeryStatus(record: SurgeryStatusRecord, filter?: StatusCirurgia | ''): boolean {
  return !filter || getSurgeryStatus(record) === filter;
}

// Classe da etiqueta: verde (consolidada), âmbar (pendente) e neutra (declinada).
export function getSurgeryStatusPillClass(value: StatusCirurgia): 'ok' | 'warning' | 'declined' {
  if (value === 'Consolidada') return 'ok';
  return value === 'Declinada' ? 'declined' : 'warning';
}

// Texto do status com o motivo, para relatórios e exportações: "Declinada (Desistência do paciente)".
export function describeSurgeryStatus(record: SurgeryStatusRecord): string {
  const status = getSurgeryStatus(record);
  const label = status === 'Declinada' ? getMotivoDeclinioLabel(record.motivoDeclinio) : '';
  const motivo = label && record.descricaoMotivoDeclinio?.trim() ? `${label}: ${record.descricaoMotivoDeclinio.trim()}` : label;
  return motivo ? `${getSurgeryStatusLabel(status)} (${motivo})` : getSurgeryStatusLabel(status);
}
