import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais (pt-BR-FranciscaNeural).
export const sendLogTutorial = defineStaticAudioTutorial({
  id: 'send-log', view: 'settings', title: 'Missão: acompanhar os envios de e-mail e notificações',
  description: 'Veja o que foi enviado, para quem, se deu certo, e reenvie um convite que falhou.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-envios"]', title: 'Abra Envios', objective: 'Clique em Envios.', narration: 'Clique em Envios para ver os e-mails e as notificações enviados nesta clínica.', action: 'click' },
    { id: 'overview', target: '[data-tour="send-log-overview"]', title: 'O que é registrado', objective: 'Entenda a lista.', narration: 'Aqui ficam os convites, as recuperações de senha, os avisos da agenda, as notificações e os links do WhatsApp, com quem enviou, para quem e quando. O conteúdo, os códigos e os telefones nunca são gravados, e cada registro fica guardado por noventa dias.', action: 'continue' },
    { id: 'summary', target: '[data-tour="send-log-summary"]', title: 'Resumo da semana', objective: 'Veja os totais.', narration: 'Os cartões mostram quantos envios deram certo, ficaram na fila, falharam ou foram cancelados nos últimos sete dias. Toque em um cartão para filtrar a lista.', action: 'continue' },
    { id: 'filters', target: '[data-tour="send-log-filters"]', title: 'Filtrar', objective: 'Escolha o que mostrar.', narration: 'Filtre por canal, tipo, situação ou período, ou procure pelo nome ou e-mail de quem enviou ou recebeu.', action: 'continue' },
    { id: 'list', target: '[data-tour="send-log-list"]', title: 'Lista de envios', objective: 'Leia cada envio.', narration: 'Clique no título de uma coluna para ordenar. Quando um envio falha, o motivo aparece embaixo da situação. Se um convite de primeiro acesso falhou, use o botão Reenviar: ele vai para o e-mail atual do cadastro.', action: 'continue' },
    { id: 'export', target: '[data-tour="send-log-export"]', title: 'Exportar', objective: 'Gere o relatório.', narration: 'Exporte a lista filtrada em PDF ou planilha, sempre com a logomarca da clínica.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'envios');
