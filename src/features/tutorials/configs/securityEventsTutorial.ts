import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const securityEventsTutorial = defineStaticAudioTutorial({
  id: 'security-events', view: 'settings', title: 'Missão: ler os eventos de segurança',
  description: 'Acompanhe tentativas de acesso e outros eventos de segurança.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-seguranca"]', title: 'Abra Eventos de segurança', objective: 'Clique em Eventos de segurança.', narration: 'Clique em Eventos de segurança para ver o que aconteceu com os acessos da clínica.', action: 'click' },
    { id: 'overview', target: '[data-tour="security-events-overview"]', title: 'O que aparece', objective: 'Entenda os eventos.', narration: 'Aqui aparecem eventos como tentativas de login recusadas e acessos negados. Eles servem para acompanhar padrões e não bloqueiam ninguém sozinhos.', action: 'continue' },
    { id: 'list', target: '[data-tour="security-events-list"]', title: 'Tabela de eventos', objective: 'Leia cada evento.', narration: 'Cada linha mostra a data, o tipo de evento, a operação e o motivo. Muitas falhas seguidas na mesma conta merecem atenção: oriente o usuário a trocar a senha.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'eventos-seguranca');
