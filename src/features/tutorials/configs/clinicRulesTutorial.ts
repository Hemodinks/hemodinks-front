import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const clinicRulesTutorial = defineStaticAudioTutorial({
  id: 'clinic-rules', view: 'settings', title: 'Missão: exigências da cirurgia e mensagens',
  description: 'Defina o que é obrigatório antes da cirurgia e os textos do WhatsApp.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-configuracoes"]', title: 'Abra Configurações', objective: 'Clique em Configurações.', narration: 'As regras que valem para toda a clínica ficam no fim desta aba. Clique em Configurações para continuar.', action: 'click' },
    { id: 'requirements', target: '[data-tour="options-surgery-rules"]', title: 'Exigências da cirurgia', objective: 'Entenda o aviso e as duas exigências.', narration: 'Escolha com quantos dias de antecedência o Painel avisa sobre pendências. A guia de autorização sempre conta. Se você ligar a exigência de fornecedor de OPME ou de documento anexado, o paciente só é salvo com esse dado preenchido, tanto no cadastro quanto na edição. Se faltar, a ficha leva até o campo e o destaca. A importação por planilha não é bloqueada.', action: 'continue' },
    { id: 'messages', target: '[data-tour="options-whatsapp"]', title: 'Mensagens do WhatsApp', objective: 'Veja onde editar os textos.', narration: 'Aqui ficam os textos prontos que abrem no WhatsApp de quem envia. As palavras entre chaves são trocadas pelo nome do paciente, pela data, pela hora e pelo hospital. Não inclua diagnóstico nem procedimento. Campo vazio volta ao texto padrão.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'regras-clinica');
