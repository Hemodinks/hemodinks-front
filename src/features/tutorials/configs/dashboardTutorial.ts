import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const dashboardTutorial = defineStaticAudioTutorial({
  id: 'dashboard-overview', view: 'dashboard', title: 'Missão: ler o Painel',
  description: 'Entenda os números, as pendências e os indicadores da clínica.',
  steps: [
    { id: 'stats', target: '[data-tour="dashboard-stats"]', title: 'Os números de hoje', objective: 'Conheça os cartões do topo.', narration: 'Estes cartões resumem a clínica conforme o seu perfil. Alguns também são atalhos: clique em Cirurgias a receber para abrir o faturamento.', action: 'continue' },
    { id: 'pending', target: '[data-tour="dashboard-pending"]', title: 'Pendências e eventos', objective: 'Saiba o que pede atenção.', narration: 'Aqui ficam as pendências de faturamento e os próximos eventos. Quando houver, aparecem logo abaixo as cirurgias próximas com algo faltando, como guia ou documento, e os prazos para recorrer de glosas.', action: 'continue' },
    { id: 'indicators', target: '[data-tour="dashboard-indicators"]', title: 'Indicadores', objective: 'Leia os tempos e a taxa de glosa.', narration: 'Os indicadores mostram quanto tempo a cirurgia leva para ser consolidada e para ser paga, e quanto foi glosado. Verde indica um bom resultado, amarelo é a média e vermelho pede atenção. Troque o período nos botões. Havendo dados, a tabela compara os convênios.', action: 'continue', waitMs: 8000 },
  ],
} satisfies TutorialConfig, 'painel-inicial');
