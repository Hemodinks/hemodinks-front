import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const medicalGroupsTutorial = defineStaticAudioTutorial({
  id: 'medical-groups', view: 'medicalGroups', title: 'Missão: organizar grupos médicos',
  description: 'Reúna médicos em grupos para avisá-los de uma vez pela agenda.',
  steps: [
    { id: 'overview', target: '[data-tour="medical-groups-overview"]', title: 'Grupos médicos', objective: 'Entenda para que servem.', narration: 'Um grupo reúne vários médicos. Na agenda, você escolhe o grupo como destinatário e todos recebem o aviso de uma vez.', action: 'continue' },
    { id: 'new', target: '[data-tour="medical-groups-new"]', title: 'Novo grupo', objective: 'Clique para abrir o cadastro.', narration: 'Clique em Novo grupo médico para abrir o formulário. Neste treinamento, nada será gravado.', action: 'click' },
    { id: 'form', target: '[data-tour="medical-groups-form"]', title: 'Nome do grupo', objective: 'Dê um nome claro.', narration: 'Dê um nome que deixe claro quem faz parte, por exemplo a especialidade ou o plantão. Um grupo inativo não aparece na agenda.', action: 'continue' },
    { id: 'members', target: '[data-tour="medical-groups-members"]', title: 'Membros', objective: 'Escolha os médicos.', narration: 'Marque os médicos que fazem parte do grupo. Use a busca para encontrar mais rápido e o botão para marcar todos os que estão visíveis.', action: 'continue' },
    { id: 'save', target: '[data-tour="medical-groups-save"]', title: 'Salvar', objective: 'Localize o botão de salvar.', narration: 'Revise o nome e os membros antes de salvar. Neste tutorial, apenas localize o botão. O grupo não será criado.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'grupos-medicos');
