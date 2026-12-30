import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const patientAuditTutorial = defineStaticAudioTutorial({
  id: 'patient-audit', view: 'patientAudit', title: 'Missão: consultar a auditoria de pacientes',
  description: 'Veja quem incluiu, alterou, inativou ou reativou pacientes e cirurgias.',
  steps: [
    { id: 'overview', target: '[data-tour="patient-audit-overview"]', title: 'Auditoria de pacientes', objective: 'Entenda o que é registrado.', narration: 'A auditoria mostra as inclusões, alterações, inativações e reativações de pacientes, e as movimentações dos atendimentos da clínica, com data, hora e responsável.', action: 'continue' },
    { id: 'filters', target: '[data-tour="patient-audit-filters"]', title: 'Filtros', objective: 'Restrinja a busca.', narration: 'Filtre por paciente, pelo tipo de ação e pelo período do registro. Marque Somente alterações para esconder as consultas e ver só o que mudou.', action: 'continue' },
    { id: 'results', target: '[data-tour="patient-audit-results"]', title: 'Resultado', objective: 'Leia os registros.', narration: 'Os registros aparecem do mais recente para o mais antigo, com o que mudou em cada um. Use a paginação para avançar. A ficha de cada paciente também tem a sua própria trilha de auditoria.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'auditoria-pacientes');
