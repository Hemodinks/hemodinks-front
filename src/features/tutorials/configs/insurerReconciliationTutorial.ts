import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const insurerReconciliationTutorial = defineStaticAudioTutorial({
  id: 'insurer-reconciliation', view: 'billing', title: 'Missão: importar o demonstrativo do convênio',
  description: 'Dê baixa em vários pagamentos e glosas a partir de um arquivo.',
  steps: [
    { id: 'open', target: '[data-tour="billing-reconcile"]', title: 'Abra a importação', objective: 'Clique em Importar demonstrativo.', narration: 'O convênio costuma enviar um demonstrativo com tudo o que pagou e glosou. Em vez de lançar um por um, clique em Importar demonstrativo.', action: 'click' },
    { id: 'picker', target: '[data-tour="reconciliation-picker"]', title: 'Escolha o arquivo', objective: 'Conheça os formatos aceitos.', narration: 'O sistema aceita o arquivo TISS em XML ou uma planilha CSV. Se o convênio enviar em outro formato, baixe o modelo CSV e preencha as colunas.', action: 'continue' },
    { id: 'review', target: '[data-tour="reconciliation-intro"]', title: 'Confira antes da baixa', objective: 'Entenda a prévia e a confirmação.', narration: 'Primeiro aparece uma prévia com a situação de cada linha: pago, pago com glosa, já conciliado ou sem correspondência. Revise o que não foi encontrado. Nada é alterado até você confirmar a baixa.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'demonstrativo-convenio');
