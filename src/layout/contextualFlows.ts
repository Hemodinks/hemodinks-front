import type { AppView } from '../appTypes';

export type ContextualFlow = {
  id: string;
  title: string;
  steps: string[];
};

export type ViewFlows = {
  title: string;
  description: string;
  flows: ContextualFlow[];
};

export const CONTEXTUAL_FLOWS: Record<AppView, ViewFlows> = {
  dashboard: {
    title: 'Painel inicial',
    description: 'Acompanhe os indicadores da clínica e acesse rapidamente cada módulo.',
    flows: [
      { id: 'dashboard-overview', title: 'Consultar os indicadores', steps: ['Confira os totais e alertas nos cartões.', 'Use os atalhos dos cartões para abrir o módulo relacionado.', 'Abra as notificações no topo para ver as pendências.'] },
      { id: 'dashboard-navigation', title: 'Acessar um módulo', steps: ['Localize o módulo no menu lateral.', 'Selecione o item desejado.', 'Confirme o nome da tela no topo da aplicação.'] },
    ],
  },
  users: {
    title: 'Usuários',
    description: 'Cadastre, localize e mantenha os acessos dos usuários da clínica.',
    flows: [
      { id: 'users-create', title: 'Cadastrar usuário', steps: ['Selecione “Novo usuário”.', 'Preencha os dados pessoais e escolha o perfil (abaixo dele aparece o que o perfil acessa).', 'Adicione foto ou documentos, se necessário.', 'Selecione “Cadastrar usuário”.'] },
      { id: 'users-manage', title: 'Editar ou excluir usuário', steps: ['Localize o usuário pela busca ou pelo filtro de perfil.', 'Use o lápis para editar e salve as alterações.', 'Em “⋯”, veja detalhes e contato, gere uma senha temporária ou exclua o usuário.'] },
    ],
  },
  profile: {
    title: 'Meu cadastro',
    description: 'Atualize seus próprios dados cadastrais e documentos.',
    flows: [
      { id: 'profile-update', title: 'Atualizar cadastro', steps: ['Revise os dados apresentados no formulário.', 'Altere os campos necessários.', 'Atualize foto ou documentos, se desejado.', 'Selecione “Salvar alterações”.'] },
    ],
  },
  patients: {
    title: 'Pacientes - Cirurgias',
    description: 'Gerencie pacientes, cirurgias, procedimentos, arquivos e observações.',
    flows: [
      { id: 'patients-create', title: 'Cadastrar paciente ou cirurgia', steps: ['Selecione “Novo paciente”.', 'Informe paciente, hospital, cirurgião e convênio.', 'Adicione um ou mais procedimentos.', 'Complete os demais dados e selecione “Cadastrar paciente”.', 'Se faltar algum dado, a ficha leva até o campo, destaca-o em vermelho e explica o que falta.'] },
      { id: 'patients-filter-export', title: 'Filtrar e exportar', steps: ['Selecione “Filtros” e informe os critérios desejados.', 'Confira a lista; os filtros aplicados aparecem como etiquetas acima da tabela.', 'Selecione “Exportar” e escolha o escopo da exportação.', 'Selecione PDF ou Planilha.'] },
      { id: 'patients-manage', title: 'Gerenciar um cadastro', steps: ['Localize o paciente na tabela; selecione o nome para ver as informações adicionais.', 'Use o lápis para editar e “Mais ações” (⋯) para observações, inativar ou reativar. Anexos aparecem como selo ao lado do lápis.', 'Salve as alterações ou confirme a ação solicitada.'] },
      { id: 'patients-import', title: 'Importar pacientes por planilha', steps: ['Selecione “Importar planilha” (aparece só para a administração da clínica).', 'Baixe o modelo, preencha uma linha por paciente e envie o arquivo.', 'Confira na prévia o que está pronto, duplicado ou com erro. Nascimento, telefone e e-mail são opcionais.', 'Selecione “Importar”; antes disso, nada é gravado.'] },
      { id: 'patients-repeat', title: 'Repetir uma cirurgia', steps: ['Abra a ficha e selecione “Repetir cirurgia”, ou use “⋯” na linha da lista.', 'Preencha o paciente e as datas; equipe, hospital, convênio, OPME e procedimentos já vêm copiados.', 'Confira e selecione “Cadastrar paciente”.'] },
      { id: 'patients-decline', title: 'Registrar que o paciente desistiu', steps: ['Abra a ficha de uma cirurgia ainda não consolidada.', 'Em “Status da cirurgia”, selecione “Paciente desistiu”.', 'Escolha o motivo (em “Outro motivo”, descreva em até 500 caracteres) e confirme em “Marcar como declinada”: a cirurgia sai de não consolidadas, de a receber e das pendências.', 'Para voltar atrás, selecione “Desfazer” na ficha; para achar as declinadas, use o filtro “Status da cirurgia”.'] },
      { id: 'patients-appeal', title: 'Gerar a carta de recurso de glosa', steps: ['Na ficha, em “Financeiro”, informe a data e o motivo da glosa e salve.', 'Selecione “Carta de recurso” e confira os dados, o valor e a justificativa.', 'Selecione “Gerar PDF”, assine e envie ao convênio.', 'Informe a data em “Marcar como enviado”: o aviso de prazo sai do Painel.'] },
    ],
  },
  billing: {
    title: 'Faturamento médico',
    description: 'Consulte a visão financeira consolidada dos atendimentos.',
    flows: [
      { id: 'billing-query', title: 'Consultar faturamento', steps: ['Busque pelo paciente ou selecione “Filtros” e informe o período e os critérios.', 'Selecione “Consultar”; os filtros aplicados aparecem como etiquetas.', 'Confira os indicadores e a lista de cirurgias.', 'Use as ações da linha para ver o resumo ou o faturamento completo.'] },
      { id: 'billing-agreed', title: 'Comparar com o valor combinado', steps: ['Confira a faixa “Pago x combinado” acima da lista: ela soma só as cirurgias desta consulta (a Equipe não vê valores negociados).', 'Na coluna “Pago x combinado”, veja a diferença de cada cirurgia.', 'Em “Filtros”, escolha a situação (por exemplo, “Abaixo do combinado”) ou outro modelo de cálculo.', 'Os preços e percentuais ficam em Opções → Convênios.'] },
      { id: 'billing-reconcile', title: 'Importar demonstrativo do convênio', steps: ['Selecione “Importar demonstrativo” (aparece se o seu perfil permitir).', 'Escolha o XML TISS ou a planilha CSV; se precisar, baixe o modelo.', 'Confira a situação de cada linha na prévia; nada é alterado ainda.', 'Confirme a baixa para registrar os pagamentos e as glosas.'] },
    ],
  },
  reports: {
    title: 'Relatórios',
    description: 'Monte consultas analíticas e gere arquivos para conferência.',
    flows: [
      { id: 'reports-export', title: 'Consultar e exportar relatório', steps: ['Selecione “Filtros” e informe período, equipe, locais ou situação.', 'Selecione “Consultar” e confira a quantidade de cirurgias encontrada.', 'Use “Detalhes” na linha para ver valores, procedimentos e checklist.', 'Selecione “Exportar”, escolha o formato e depois PDF ou Planilha.'] },
      { id: 'reports-agreed', title: 'Incluir pago x combinado', steps: ['Em “Filtros”, escolha a situação ou o modelo de cálculo do pago x combinado.', 'Selecione “Consultar” e confira a faixa com a soma das cirurgias comparadas.', 'Ao exportar, o PDF e a Planilha trazem a comparação e o modelo de cálculo usado.'] },
    ],
  },
  tutorials: {
    title: 'Tutoriais interativos',
    description: 'Assista a demonstrações sanitizadas dos principais fluxos do Hemodinks.',
    flows: [
      { id: 'tutorials-watch', title: 'Assistir a um tutorial', steps: ['Escolha o tutorial desejado.', 'Use os controles do player para reproduzir, pausar ou ajustar o volume.', 'Acompanhe a narração e as legendas exibidas no vídeo.'] },
    ],
  },
  patientAudit: {
    title: 'Auditoria de pacientes',
    description: 'Acompanhe quem incluiu, alterou, inativou ou reativou pacientes e atendimentos da clínica.',
    flows: [
      { id: 'patient-audit-filter', title: 'Consultar a auditoria', steps: ['Abra os filtros e informe o paciente, o período, a ação ou os mesmos critérios de Pacientes - Cirurgias.', 'Deixe “Somente alterações” marcado para esconder as consultas.', 'Confira na coluna “Detalhes” o motivo informado ou os valores antes e depois.'] },
      { id: 'patient-audit-settings', title: 'Auditar atendimentos', steps: ['Abra Opções → Configurações.', 'Ligue “Auditar alterações de pacientes e atendimentos”.', 'A partir daí, cada alteração passa a guardar os valores antes e depois (textos clínicos só como “alterado”).'] },
    ],
  },
  billingHistory: {
    title: 'Histórico',
    description: 'Analise o faturamento por ano, mês e trimestre, em detalhes ou por meio de gráficos.',
    flows: [
      { id: 'billing-history-query', title: 'Consultar o histórico', steps: ['Selecione a aba “Histórico”.', 'Escolha o ano no dashboard de destaques trimestrais.', 'Abra o ano desejado para visualizar os meses de Cirurgias Consolidadas.', 'Abra um mês para conferir o total faturado, as glosas, o total líquido, os atendimentos pagos e os pendentes.', 'Consulte os faturamentos na tabela e use a ação “Informações resumidas” para ver os detalhes do atendimento.'] },
      { id: 'billing-history-highlights', title: 'Interpretar os destaques trimestrais', steps: ['Consulte os quatro cartões de trimestre na parte superior da tela.', 'O mês em verde claro representa o maior faturamento do trimestre.', 'O mês em vermelho claro representa o menor faturamento do trimestre.', 'Localize as mesmas cores nos accordions dos meses dentro de cada ano.', 'Ao abrir outro mês, o accordion anterior será fechado automaticamente.'] },
      { id: 'billing-history-charts', title: 'Consultar os gráficos', steps: ['Selecione a aba “Gráficos”.', 'Escolha o ano que deseja analisar.', 'No gráfico de barras, compare o total faturado em cada mês.', 'No gráfico circular, confira a participação de cada trimestre no total anual.', 'Passe o cursor ou use o teclado sobre as barras e os setores do gráfico para consultar ano, trimestre, mês, valor e percentual.'] },
      { id: 'billing-history-files', title: 'Gerenciar arquivos mensais', steps: ['Na aba “Histórico”, abra o ano e o mês desejados.', 'Consulte os documentos vinculados ao mês.', 'Se o seu perfil permitir, selecione “Anexar arquivos” para enviar novos documentos.', 'Use as ações do arquivo para baixar ou excluir o documento.'] },
      { id: 'billing-history-receivables', title: 'Ver o que há para receber', steps: ['Selecione a aba “A receber”.', 'Nos primeiros cartões, veja há quanto tempo cada valor está em aberto.', 'Em “Previsão de entrada”, veja quando ele deve ser pago, pelo prazo médio de cada convênio.', 'Na tabela, compare os convênios.'] },
      { id: 'billing-history-agreed', title: 'Conferir pago x combinado', steps: ['Selecione a aba “Pago x combinado” (a Equipe não vê valores negociados).', 'Comece por “A menos, sem explicação”: é o que faltou e nenhuma glosa justifica.', 'Na lista, use “Ver conta” para entender o cálculo da cirurgia.', 'Se aparecer “Preços que faltam cadastrar”, um administrador cadastra em Opções → Convênios.'] },
      { id: 'billing-history-statement', title: 'Emitir o extrato do médico', steps: ['Selecione a aba “Extrato”.', 'Escolha o mês e o ano e, se o seu perfil permitir, o médico.', 'Confira os valores e a lista de cirurgias.', 'Selecione “Baixar PDF”.'] },
    ],
  },
  medicalGroups: {
    title: 'Grupos médicos',
    description: 'Organize médicos em grupos utilizados pela agenda e pelas notificações.',
    flows: [
      { id: 'groups-create', title: 'Cadastrar grupo médico', steps: ['Selecione “Novo grupo médico”.', 'Informe o nome do grupo.', 'Selecione os médicos participantes (use a busca ou “Selecionar todos”; ao menos um é obrigatório).', 'Selecione “Cadastrar grupo médico”.'] },
      { id: 'groups-manage', title: 'Editar ou excluir grupo', steps: ['Localize o grupo pela busca ou pela tabela.', 'Use o lápis para alterar nome ou participantes.', 'Use a lixeira para excluir e confirme a operação.'] },
    ],
  },
  agenda: {
    title: 'Agenda e notificações',
    description: 'Cadastre compromissos e controle seus lembretes e destinatários.',
    flows: [
      { id: 'agenda-create', title: 'Cadastrar evento', steps: ['Selecione “Novo evento” ou o “+” de um dia no calendário.', 'Preencha título, início e término (os atalhos de duração ajustam o término).', 'Defina lembretes e destinatários, se necessário; a mensagem aparece depois de escolher os destinatários.', 'Selecione “Criar evento”.'] },
      { id: 'agenda-manage', title: 'Gerenciar evento', steps: ['Localize o evento no calendário ou na lista.', 'Abra o evento para editar seus dados.', 'Salve, marque como concluído ou exclua o evento.'] },
    ],
  },
  settings: {
    title: 'Opções',
    description: 'Ajuste a aparência, as credenciais de acesso e as regras dos convênios, e acompanhe os registros técnicos da clínica.',
    flows: [
      { id: 'settings-theme', title: 'Alterar tema', steps: ['Encontre a seção “Tema”.', 'Selecione “Claro” ou “Escuro”.', 'A preferência é aplicada imediatamente.'] },
      { id: 'settings-password', title: 'Alterar senha', steps: ['Informe a senha atual.', 'Digite e confirme a nova senha.', 'Envie o formulário e aguarde a confirmação.'] },
      { id: 'settings-insurers', title: 'Definir regras de um convênio', steps: ['Selecione a aba “Convênios” (só administradores).', 'No passo 1, escolha como somar cirurgias com mais de um procedimento; vale para todos os convênios.', 'No passo 2, escolha o convênio na lista.', 'Informe o percentual dos demais procedimentos e os dias para recorrer de glosa, e selecione “Salvar regras”.'] },
      { id: 'settings-insurer-prices', title: 'Cadastrar preço combinado', steps: ['Na aba “Convênios”, escolha o convênio e selecione “Novo preço”.', 'Digite o nome ou o código do procedimento, ou use “Ver lista” para procurar.', 'Informe o valor e a data em que ele começa a valer, e selecione “Salvar preço”.', 'Em caso de reajuste, encerre o preço atual na véspera e cadastre outro.'] },
      { id: 'settings-appeal-texts', title: 'Editar os textos da carta de recurso', steps: ['Na aba “Convênios”, vá ao passo 3.', 'Escolha o motivo da glosa.', 'Escreva a justificativa e selecione “Salvar texto”.'] },
      { id: 'settings-surgery-rules', title: 'Definir as exigências da cirurgia', steps: ['Na aba “Configurações”, vá à seção “Clínica” (só administradores).', 'Informe com quantos dias de antecedência o Painel avisa.', 'Ligue as exigências de OPME ou de documento, se quiser bloquear o cadastro sem esses dados; ao salvar sem eles, a ficha leva até o campo.', 'Selecione “Salvar regras”.'] },
      { id: 'settings-monitoring', title: 'Consultar o monitoramento', steps: ['Selecione a aba “Monitoramento” no topo de Opções.', 'Confira os erros registrados e a data e hora de cada ocorrência.', 'Analise módulo, método, linha, usuário, operação e identificação da requisição.', 'Consulte a sequência do fluxo de classes para acompanhar a origem do erro.', 'Quando disponível, abra “Query” para visualizar o comando relacionado.', 'Use “Atualizar” para buscar os registros mais recentes e navegue pelas páginas quando houver mais resultados.'] },
      { id: 'settings-monitoring-clear', title: 'Limpar os logs de erro', steps: ['Acesse a aba “Monitoramento”.', 'Selecione “Limpar logs”.', 'Leia o aviso e confirme em “Limpar logs”.', 'Os registros atuais serão removidos, mas novos erros continuarão sendo registrados automaticamente.'] },
    ],
  },
  clinics: {
    title: 'Clínicas',
    description: 'Administre tenants, planos, módulos, identidade visual e equipes.',
    flows: [
      { id: 'clinics-create', title: 'Cadastrar clínica', steps: ['Selecione a opção para adicionar uma clínica.', 'Informe identidade, plano, módulos e limites.', 'Cadastre o administrador e, se necessário, a equipe inicial.', 'Selecione “Salvar clínica”.'] },
      { id: 'clinics-switch', title: 'Entrar em outra clínica', steps: ['Localize a clínica na listagem (a busca aceita nome, identificador ou CNPJ).', 'Selecione “Acessar” na linha da clínica.', 'Confirme a troca e aguarde o painel ser atualizado.'] },
      { id: 'clinics-manage', title: 'Editar ou desativar clínica', steps: ['Localize a clínica desejada (o Administrador vê o resumo da própria clínica).', 'Abra a edição para ajustar dados, logo ou equipes; plano, módulos e assinatura só o SuperAdministrador altera.', 'Salve as alterações ou, em “⋯”, confirme a desativação.'] },
    ],
  },
};

