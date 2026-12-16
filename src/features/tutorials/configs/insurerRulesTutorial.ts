import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const insurerRulesTutorial = defineStaticAudioTutorial({
  id: 'insurer-rules', version: 2, view: 'settings', title: 'Missão: regras e preços dos convênios',
  description: 'Defina o cálculo, o percentual, o prazo de glosa, os preços e os textos da carta.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-convenios"]', title: 'Abra a aba Convênios', objective: 'Clique em Convênios.', narration: 'Tudo o que a clínica combinou com os convênios fica nesta aba. Clique em Convênios para continuar.', action: 'click' },
    { id: 'model', target: '[data-tour="options-convenios-model"]', title: 'Passo 1: como calcular', objective: 'Entenda os dois modelos de cálculo.', narration: 'Primeiro, veja como somar uma cirurgia com mais de um procedimento. No percentual por convênio, o procedimento de maior preço vale cem por cento e os demais valem o percentual do convênio. Em somar tudo, todos valem cem por cento. A escolha vale para todos os convênios.', action: 'continue' },
    { id: 'list', target: '[data-tour="options-convenios-list"]', title: 'Passo 2: escolha o convênio', objective: 'Clique em um convênio da lista.', narration: 'A lista mostra um resumo de cada convênio. Um convênio novo entra aqui depois que você digita o nome dele na ficha de um paciente e salva. Clique em um convênio para abrir as regras e os preços.', action: 'click' },
    { id: 'rules', target: '[data-tour="options-convenios-rules"]', title: 'Regras do convênio', objective: 'Veja o percentual e o prazo de glosa.', narration: 'Aqui ficam o percentual dos demais procedimentos e o prazo, em dias, para recorrer de uma glosa. Altere o que precisar e use Salvar regras. Em branco, o sistema usa o percentual padrão.', action: 'continue' },
    { id: 'prices', target: '[data-tour="options-convenios-prices"]', title: 'Preços combinados', objective: 'Saiba onde cadastrar cada preço.', narration: 'Em Novo preço, digite o nome ou o código do procedimento. Se não lembrar, abra a lista de procedimentos e escolha. Informe o valor e a data em que ele começa a valer. Cada cirurgia usa o preço que valia na data dela.', action: 'continue' },
    { id: 'letter', target: '[data-tour="options-appeal-texts"]', title: 'Passo 3: textos da carta', objective: 'Veja a justificativa de cada motivo de glosa.', narration: 'Por fim, escolha um motivo de glosa e escreva a justificativa que já deve vir pronta na carta de recurso. Quem gera a carta ainda pode ajustar o texto.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'regras-convenios');
