import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const settingsAuditTutorial = defineStaticAudioTutorial({
  id: 'settings-audit', view: 'settings', title: 'Missão: auditar as alterações de configurações',
  description: 'Veja quem mudou tema, senha, e-mail ou verificação em duas etapas.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-auditoria"]', title: 'Abra a auditoria', objective: 'Clique em Auditoria de configurações.', narration: 'Clique em Auditoria de configurações para ver o histórico das mudanças feitas na clínica.', action: 'click' },
    { id: 'overview', target: '[data-tour="settings-audit-overview"]', title: 'O que é registrado', objective: 'Entenda a lista.', narration: 'Aqui aparecem as mudanças de tema, cores, Painel inicial, senha, e-mail e verificação em duas etapas, com quem fez e quando. Senhas, códigos e e-mails nunca são gravados.', action: 'continue' },
    { id: 'filter', target: '[data-tour="settings-audit-filter"]', title: 'Filtrar e atualizar', objective: 'Escolha o que mostrar.', narration: 'Use o campo Mostrar para ver só um tipo de alteração e o botão ao lado para atualizar a lista.', action: 'continue' },
    { id: 'list', target: '[data-tour="settings-audit-list"]', title: 'Histórico', objective: 'Leia cada alteração.', narration: 'Cada linha mostra a data, o usuário, a configuração, o que mudou e se deu certo. Quando a equipe usa um acesso coletivo, o nome de quem operou também aparece.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'auditoria-configuracoes');
