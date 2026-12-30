import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const glosaAppealTutorial = defineStaticAudioTutorial({
  id: 'glosa-appeal', view: 'patients', title: 'Missão: recorrer de uma glosa',
  description: 'Registre a glosa, gere a carta de recurso em PDF e marque o envio.',
  steps: [
    { id: 'open', target: '[data-tour="patients-open-first"]', title: 'Abra uma ficha', objective: 'Clique no primeiro paciente da lista.', narration: 'O recurso de glosa começa na ficha do paciente. No dia a dia, abra a ficha da cirurgia que foi glosada. Agora, clique na ação destacada do primeiro paciente.', action: 'click' },
    { id: 'register', target: '[data-tour="patient-glosa"]', title: 'Registre a glosa', objective: 'Conheça os campos do recurso.', narration: 'Informe a data da glosa e o motivo. Se o prazo ficar em branco, o sistema calcula pelos dias cadastrados no convênio. Salve a ficha antes de gerar a carta, porque ela usa os dados salvos.', action: 'continue', waitMs: 8000 },
    { id: 'letter', target: '[data-tour="patient-appeal-letter"]', title: 'Abra a carta', objective: 'Clique em Carta de recurso.', narration: 'Com a glosa registrada e salva, clique em Carta de recurso.', action: 'click' },
    { id: 'data', target: '[data-tour="appeal-letter-data"]', title: 'Confira os dados', objective: 'Veja o que entra na carta.', narration: 'A carta já vem com os dados da cirurgia. Se faltar algo, como a guia ou o motivo, o sistema avisa. Nesse caso, complete a ficha e salve antes de continuar.', action: 'continue', waitMs: 8000 },
    { id: 'text', target: '[data-tour="appeal-letter-text"]', title: 'Valor e justificativa', objective: 'Saiba ajustar o texto e gerar o PDF.', narration: 'Confira o valor glosado e a justificativa, que já vem escrita conforme o motivo. Você pode ajustar os dois, e a mudança vale só para esta carta. Gerar PDF cria o arquivo com a logomarca da clínica, pronto para assinar.', action: 'continue' },
    { id: 'sent', target: '[data-tour="appeal-letter-sent"]', title: 'Marque o envio', objective: 'Entenda o aviso de prazo.', narration: 'Depois de enviar o recurso ao convênio, informe a data e use Marcar como enviado. Assim, o aviso de prazo sai do Painel. Neste tutorial, não é preciso marcar nada.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'recurso-glosa');
