import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const agendaCalendarTutorial = defineStaticAudioTutorial({
  id: 'agenda-calendar', view: 'agenda', title: 'Missão: levar eventos para a sua agenda',
  description: 'Adicione eventos ao Google Agenda ou ao calendário do celular.',
  steps: [
    { id: 'cards', target: '[data-tour="agenda-overview"]', title: 'Adicionar à minha agenda', objective: 'Encontre a opção no evento.', narration: 'Em cada evento ainda não concluído, use Adicionar à minha agenda. Você pode abrir no Google Agenda ou baixar o arquivo ponto i c s, que funciona no Outlook e no calendário do celular.', action: 'continue' },
    { id: 'notifications', target: '[data-tour="agenda-notification-center"]', title: 'Avisos', objective: 'Veja onde chegam os lembretes.', narration: 'Os lembretes da agenda chegam neste sino. Para receber avisos mesmo com a aba fechada, ative as notificações do navegador em Opções, na aba Configurações.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'agenda-calendario');
