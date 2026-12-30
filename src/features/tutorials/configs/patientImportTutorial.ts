import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const patientImportTutorial = defineStaticAudioTutorial({
  id: 'patient-import', view: 'patients', title: 'Missão: importar pacientes por planilha',
  description: 'Traga vários pacientes de uma vez, com conferência antes de gravar.',
  steps: [
    { id: 'open', target: '[data-tour="patients-import"]', title: 'Abra a importação', objective: 'Clique em Importar planilha.', narration: 'Você pode cadastrar até duzentos pacientes de uma só vez, a partir de uma planilha. Clique em Importar planilha.', action: 'click' },
    { id: 'picker', target: '[data-tour="patient-import-picker"]', title: 'Baixe o modelo', objective: 'Saiba onde baixar o modelo e enviar o arquivo.', narration: 'Comece por Baixar modelo. Ele já vem com as colunas certas. Preencha uma linha para cada paciente e salve em Excel ou CSV. Só o nome é obrigatório. Depois, use Escolher planilha para enviar o arquivo.', action: 'continue' },
    { id: 'rules', target: '[data-tour="patient-import-rules"]', title: 'O que fica de fora', objective: 'Entenda o que não é importado.', narration: 'Convênio, hospital e médico precisam estar cadastrados na clínica, com o mesmo nome. Um paciente com CPF já cadastrado não entra de novo. Sem CPF, um nome igual ao de outro paciente também fica de fora.', action: 'continue' },
    { id: 'review', target: '[data-tour="patient-import-intro"]', title: 'Confira antes de gravar', objective: 'Entenda a prévia e a confirmação.', narration: 'Ao enviar o arquivo, o sistema mostra uma prévia: quantos pacientes estão prontos, quantos são duplicados e quais linhas têm erro, com o motivo. Nada é gravado até você confirmar em Importar. Os motivos das linhas recusadas também ficam nas suas notificações.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'importar-pacientes');
