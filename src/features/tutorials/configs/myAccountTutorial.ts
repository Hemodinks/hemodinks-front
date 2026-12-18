import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const myAccountTutorial = defineStaticAudioTutorial({
  id: 'my-account', view: 'settings', title: 'Missão: ajustar sua conta e preferências',
  description: 'Tema, cores, atalhos do Painel e a segurança da sua conta.',
  steps: [
    { id: 'tab', target: '[data-tour="options-tab-configuracoes"]', title: 'Abra Configurações', objective: 'Clique em Configurações.', narration: 'As suas preferências e a segurança da sua conta ficam na aba Configurações. Clique nela para continuar.', action: 'click' },
    { id: 'appearance', target: '[data-tour="settings-appearance"]', title: 'Aparência', objective: 'Escolha tema e cores.', narration: 'Escolha o tema claro ou escuro e o estilo de cores do sistema. Essas escolhas valem só para você, neste navegador.', action: 'continue' },
    { id: 'tools', target: '[data-tour="settings-tools"]', title: 'Painel e ferramentas', objective: 'Defina o que aparece para você.', narration: 'Aqui você decide o que aparece no Painel inicial, como clima, notícias e relógio, liga a calculadora flutuante e ativa as notificações do navegador.', action: 'continue' },
    { id: 'security', target: '[data-tour="settings-account-security"]', title: 'Segurança da conta', objective: 'Troque a senha e o e-mail de acesso.', narration: 'Nesta área, você troca a sua senha e o e-mail usado para entrar. Use uma senha forte, que não seja usada em outros sites. Para administradores, aqui também fica a verificação em duas etapas.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'minha-conta');
