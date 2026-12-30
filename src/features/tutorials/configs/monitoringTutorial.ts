import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const monitoringTutorial = defineStaticAudioTutorial({
  id: 'monitoring', view: 'settings', settingsSection: 'monitoramento', title: 'Missão: acompanhar os erros do sistema',
  description: 'Consulte os erros técnicos registrados na clínica.',
  steps: [
    { id: 'overview', target: '[data-tour="monitoring-overview"]', title: 'Para que serve', objective: 'Entenda a tela.', narration: 'Esta tela ajuda no diagnóstico quando algo não funciona como esperado. Cada erro mostra quando aconteceu e em que parte do sistema.', action: 'continue' },
    { id: 'list', target: '[data-tour="monitoring-list"]', title: 'Lista de erros', objective: 'Abra os detalhes.', narration: 'Clique em um erro para ver os detalhes. Se a lista estiver vazia, nenhum erro foi registrado.', action: 'continue' },
    { id: 'actions', target: '[data-tour="monitoring-actions"]', title: 'Limpar e atualizar', objective: 'Conheça as ações.', narration: 'O botão Limpar logs apaga os registros depois que o problema foi resolvido, e o botão ao lado atualiza a lista. Ao falar com o suporte, conte o horário do erro.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'monitoramento');
