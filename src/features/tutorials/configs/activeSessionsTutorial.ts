import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const activeSessionsTutorial = defineStaticAudioTutorial({
  id: 'active-sessions', view: 'settings', title: 'Missão: ver quem está online',
  description: 'Acompanhe as sessões ativas em todas as clínicas.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-sessoes"]', title: 'Abra Sessões ativas', objective: 'Clique em Sessões ativas.', narration: 'Clique em Sessões ativas para ver quem está usando o sistema agora.', action: 'click' },
    { id: 'overview', target: '[data-tour="active-sessions-overview"]', title: 'Online e recente', objective: 'Entenda a contagem.', narration: 'O título mostra quantos usuários estão online, ou seja, com atividade nos últimos minutos. A tela se atualiza sozinha a cada minuto.', action: 'continue' },
    { id: 'list', target: '[data-tour="active-sessions-list"]', title: 'Lista de sessões', objective: 'Ordene e busque.', narration: 'A tabela lista as sessões com usuário, clínica e último acesso. Clique nos cabeçalhos para ordenar e use a busca para encontrar alguém.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'sessoes-ativas');
