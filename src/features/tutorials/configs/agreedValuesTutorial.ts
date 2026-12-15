import type { TutorialConfig } from '../tutorialTypes';

// Sem `audio`: a narração usa a voz do próprio navegador (sem custo de Azure Speech).
export const agreedValuesTutorial = {
  id: 'agreed-values', view: 'billingHistory', title: 'Missão: conferir pago x combinado',
  description: 'Descubra se o convênio pagou o valor combinado em cada cirurgia.',
  steps: [
    { id: 'tab', target: '[data-tour="history-tab-agreed"]', title: 'Abra Pago x combinado', objective: 'Clique na aba Pago x combinado.', narration: 'Esta aba compara o que o convênio pagou com o preço combinado. Clique em Pago x combinado.', action: 'click' },
    { id: 'model', target: '[data-tour="agreed-head"]', title: 'Modelo de cálculo', objective: 'Veja qual cálculo está em uso.', narration: 'A etiqueta mostra o modelo de cálculo usado na comparação. Clique nela quando quiser a explicação da conta.', action: 'continue' },
    { id: 'filters', target: '[data-tour="agreed-filters"]', title: 'Filtros', objective: 'Conheça os filtros da comparação.', narration: 'Filtre por convênio, período, modelo de cálculo e situação. Trocar o modelo aqui vale só para esta consulta e não muda o padrão da clínica.', action: 'continue' },
    { id: 'results', target: '[data-tour="agreed-results"]', title: 'Leia o resultado', objective: 'Encontre o que vale conferir com o convênio.', narration: 'A menos, sem explicação, é o valor que faltou e que nenhuma glosa justifica. Comece por ele. Na lista de cirurgias, use Ver conta para entender cada cálculo. Cirurgias sem preço cadastrado ou ainda não pagas ficam fora da soma. A mesma comparação aparece no Faturamento, nos Relatórios e nos arquivos exportados.', action: 'continue' },
  ],
} satisfies TutorialConfig;
