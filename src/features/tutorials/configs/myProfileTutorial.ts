import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const myProfileTutorial = defineStaticAudioTutorial({
  id: 'my-profile', view: 'profile', title: 'Missão: manter o seu cadastro em dia',
  description: 'Atualize a sua foto e os seus dados pessoais.',
  steps: [
    { id: 'form', target: '[data-tour="users-form"]', title: 'Meu cadastro', objective: 'Conheça a tela.', narration: 'Esta é a sua ficha no HemoDinks. Mantenha os seus dados atualizados para que a clínica consiga falar com você.', action: 'continue' },
    { id: 'photo', target: '[data-tour="users-photo"]', title: 'Foto do perfil', objective: 'Veja onde trocar a foto.', narration: 'Aqui você envia ou troca a sua foto. Ela aparece no menu e ajuda a equipe a identificar quem fez cada registro.', action: 'continue' },
    { id: 'access', target: '[data-tour="users-profile"]', title: 'Perfil de acesso', objective: 'Entenda o que é só leitura.', narration: 'O perfil de acesso é definido pelo administrador da clínica. Se precisar de outra permissão, fale com ele.', action: 'continue' },
    { id: 'save', target: '[data-tour="users-save"]', title: 'Salvar', objective: 'Localize o botão de salvar.', narration: 'Depois de revisar os dados, clique em Salvar. Neste tutorial, apenas localize o botão. Nada será alterado.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'meu-cadastro');
