// Seções da ficha do paciente, na ordem da tela; os ids são as âncoras do índice lateral.
export const PATIENT_FORM_SECTIONS = {
  principal: { id: 'patient-section-principal', title: 'Dados principais' },
  cirurgia: { id: 'patient-section-cirurgia', title: 'Dados da cirurgia' },
  equipe: { id: 'patient-section-equipe', title: 'Equipe médica' },
  procedimentos: { id: 'patient-section-procedimentos', title: 'Procedimentos' },
  financeiro: { id: 'patient-section-financeiro', title: 'Financeiro' },
  complementares: { id: 'patient-section-complementares', title: 'Informações complementares' },
  arquivos: { id: 'patient-section-arquivos', title: 'Arquivos' },
} as const;

export const PATIENT_FORM_SECTION_LIST = Object.values(PATIENT_FORM_SECTIONS);
