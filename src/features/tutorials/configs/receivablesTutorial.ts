import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const receivablesTutorial = defineStaticAudioTutorial({
  id: 'receivables', view: 'billingHistory', title: 'Missão: acompanhar o que há para receber',
  description: 'Veja quanto falta receber, há quanto tempo e quando deve entrar.',
  steps: [
    { id: 'overview', target: '[data-tour="history-tabs"]', title: 'As abas do Histórico', objective: 'Conheça as visões disponíveis.', narration: 'O Histórico tem várias visões do mesmo faturamento. Cada aba responde a uma pergunta diferente.', action: 'continue' },
    { id: 'tab', target: '[data-tour="history-tab-receivables"]', title: 'Abra A receber', objective: 'Clique na aba A receber.', narration: 'Clique em A receber para ver as cirurgias consolidadas que ainda não foram pagas.', action: 'click' },
    { id: 'panel', target: '[data-tour="receivables-panel"]', title: 'Quanto e quando', objective: 'Leia as faixas e a previsão.', narration: 'Os primeiros cartões mostram há quanto tempo cada valor está em aberto. A previsão estima quando ele deve entrar, pelo prazo médio de pagamento de cada convênio. Verde é recente, e vermelho pede atenção. Mais abaixo, a tabela mostra os valores por convênio.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'a-receber');
