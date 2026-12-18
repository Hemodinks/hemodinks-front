import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const everydayToolsTutorial = defineStaticAudioTutorial({
  id: 'everyday-tools', view: 'tutorials', title: 'Missão: usar a ajuda e os atalhos',
  description: 'Como usar, busca rápida, calculadora e suporte em qualquer tela.',
  steps: [
    { id: 'library', target: '[data-tour="tutorials-library"]', title: 'Biblioteca de tutoriais', objective: 'Conheça a biblioteca.', narration: 'Aqui ficam todos os tutoriais que o seu perfil pode usar. Filtre pela categoria e escolha um para assistir ou fazer o passo a passo guiado.', action: 'continue' },
    { id: 'help', target: '[data-tour="help-menu"]', title: 'Como usar', objective: 'Ajuda da tela atual.', narration: 'Em qualquer tela, o botão Como usar explica o que dá para fazer ali e mostra os tutoriais guiados daquela tela. Ao lado dele fica a calculadora, quando ativada em Opções.', action: 'continue' },
    { id: 'shortcuts', target: '[data-tour="help-menu"]', title: 'Busca rápida', objective: 'Use o atalho do teclado.', narration: 'No computador, aperte Control e K, ao mesmo tempo, para abrir a busca rápida. Digite o nome de uma tela ou de um paciente e vá direto para ele.', action: 'continue' },
    { id: 'support', target: '[data-tour="support-menu"]', title: 'Falar com o suporte', objective: 'Saiba pedir ajuda.', narration: 'Se precisar de ajuda, use Falar com o suporte. Você pode escrever um e-mail que já leva a tela e o horário, ou deixar uma mensagem pelo próprio sistema.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'ajuda-atalhos');
