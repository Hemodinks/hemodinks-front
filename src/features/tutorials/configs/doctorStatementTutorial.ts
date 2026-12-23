import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const doctorStatementTutorial = defineStaticAudioTutorial({
  id: 'doctor-statement', view: 'billingHistory', title: 'Missão: emitir o extrato do médico',
  description: 'Veja o mês de um médico e baixe o extrato em PDF.',
  steps: [
    { id: 'tab', target: '[data-tour="history-tab-statement"]', title: 'Abra o Extrato', objective: 'Clique na aba Extrato.', narration: 'O extrato mostra, em uma só página, o mês de cada médico. Clique na aba Extrato.', action: 'click' },
    { id: 'filters', target: '[data-tour="statement-filters"]', title: 'Escolha o período', objective: 'Conheça os filtros do extrato.', narration: 'Escolha o mês e o ano. Se o seu perfil acompanha mais de um médico, escolha também de quem é o extrato. O mês considera a data da cirurgia.', action: 'continue' },
    { id: 'panel', target: '[data-tour="statement-panel"]', title: 'Leia o extrato', objective: 'Entenda os valores do mês.', narration: 'Os cartões mostram quanto foi faturado, pago, glosado e o que falta receber. Logo abaixo vem a lista de cirurgias. Entram nos totais só as cirurgias em que o médico foi o cirurgião principal. As participações como auxiliar aparecem em uma lista à parte, sem valores.', action: 'continue' },
    { id: 'download', target: '[data-tour="statement-download"]', title: 'Baixe em PDF', objective: 'Localize o botão Baixar PDF.', narration: 'Com o extrato na tela, use Baixar PDF para enviar ou arquivar. O documento sai com a logomarca da clínica.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'extrato-medico');
