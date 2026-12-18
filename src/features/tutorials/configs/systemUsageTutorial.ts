import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const systemUsageTutorial = defineStaticAudioTutorial({
  id: 'system-usage', view: 'settings', title: 'Missão: ler o uso do sistema',
  description: 'Descubra quais telas e funcionalidades são mais usadas.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-uso"]', title: 'Abra Uso do sistema', objective: 'Clique em Uso do sistema.', narration: 'Clique em Uso do sistema para ver quais telas e funcionalidades são mais usadas.', action: 'click' },
    { id: 'overview', target: '[data-tour="system-usage-overview"]', title: 'O que é contado', objective: 'Entenda os números.', narration: 'Cada abertura de tela e cada uso de uma funcionalidade é somado por clínica e por dia, sem identificar quem usou. Os dados ficam guardados por treze meses.', action: 'continue' },
    { id: 'filters', target: '[data-tour="system-usage-filters"]', title: 'Período e filtros', objective: 'Escolha o recorte.', narration: 'Escolha o período, a clínica e o tipo. A opção de itens sem uso há trinta dias ajuda a encontrar o que quase ninguém usa.', action: 'continue' },
    { id: 'actions', target: '[data-tour="system-usage-actions"]', title: 'Exportar e atualizar', objective: 'Leve os dados para a planilha.', narration: 'Exporte a planilha com a logomarca da clínica ou atualize os números. Antes de tirar uma tela, compare períodos e espere ter pelo menos trinta dias de dados.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'uso-sistema');
