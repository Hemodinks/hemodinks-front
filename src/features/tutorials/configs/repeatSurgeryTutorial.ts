import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const repeatSurgeryTutorial = defineStaticAudioTutorial({
  id: 'repeat-surgery', view: 'patients', title: 'Missão: repetir uma cirurgia',
  description: 'Crie um cadastro a partir de outro e conheça os atalhos da ficha.',
  steps: [
    { id: 'open', target: '[data-tour="patients-open-first"]', title: 'Abra uma ficha', objective: 'Clique no primeiro paciente da lista.', narration: 'Quando uma cirurgia é parecida com outra, você não precisa digitar tudo de novo. Comece abrindo a ficha que vai servir de base. Clique na ação destacada do primeiro paciente.', action: 'click' },
    { id: 'repeat', target: '[data-tour="patients-repeat"]', title: 'Repetir cirurgia', objective: 'Localize o botão Repetir.', narration: 'O botão Repetir abre um cadastro novo já com a equipe, o hospital, o convênio, o fornecedor de OPME e os procedimentos desta cirurgia. Você preenche o paciente e as datas. A ficha original não muda, e nada é gravado até você salvar.', action: 'continue', waitMs: 8000 },
    { id: 'shortcuts', target: '[data-tour="patients-file-actions"]', title: 'Outros atalhos da ficha', objective: 'Conheça as demais ações do topo.', narration: 'Aqui ficam os outros atalhos que o seu perfil permite usar: agendar a cirurgia na agenda, abrir uma mensagem pronta no WhatsApp do paciente e exportar a ficha em PDF ou planilha. O atalho Repetir cirurgia também aparece no menu de três pontos de cada linha da lista.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'repetir-cirurgia');
