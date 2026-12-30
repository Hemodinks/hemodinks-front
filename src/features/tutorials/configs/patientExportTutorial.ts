import type { TutorialConfig } from '../tutorialTypes';
import { defineStaticAudioTutorial } from '../tutorialNarration';

// Sem vídeo: só guiado, com a mesma voz gravada dos demais tutoriais.
export const patientExportTutorial = defineStaticAudioTutorial({
  id: 'patient-export', view: 'patients', title: 'Missão: exportar pacientes',
  description: 'Gere a lista de pacientes ou a ficha de um paciente em PDF ou planilha.',
  steps: [
    { id: 'trigger', target: '[data-tour="patients-export"]', title: 'Exportar', objective: 'Clique em Exportar.', narration: 'Clique em Exportar para abrir as opções de exportação da lista de pacientes.', action: 'click' },
    { id: 'options', target: '[data-tour="patients-export-options"]', title: 'Escopo e formato', objective: 'Escolha o que exportar.', narration: 'Escolha o escopo: todos os pacientes, só os de alguns cirurgiões ou só os dados da tela, que respeitam a busca e os filtros. Depois, gere o PDF ou a planilha. O arquivo sai com a logomarca da clínica.', action: 'continue' },
    { id: 'form', target: '[data-tour="patients-list"]', title: 'Ficha individual', objective: 'Saiba exportar um paciente.', narration: 'Para exportar um único paciente, abra a ficha dele e use Exportar ficha, em PDF ou Excel. Trate esses arquivos com cuidado: eles têm dados pessoais e de saúde.', action: 'continue' },
  ],
} satisfies TutorialConfig, 'exportar-pacientes');
