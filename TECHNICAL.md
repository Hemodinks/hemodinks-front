# Documentacao Tecnica

## Visao geral

O Hemodinks Front e uma SPA React/Vite organizada por dominios. A aplicacao concentra autenticacao, navegacao, shell visual e modais globais em `src/app`, enquanto cada modulo funcional vive em `src/features`.

Principios atuais:

- manter a interface modular por dominio
- usar TanStack Query para leituras remotas e invalidacao previsivel
- manter estados de formulario/lista em hooks pequenos
- carregar telas e modais pesados sob demanda
- privilegiar comportamento real em mobile
- validar fluxos criticos com Vitest, Playwright, axe e Lighthouse

### Camadas e direcao de dependencias

A arquitetura usa modulos verticais por funcionalidade e quatro papeis inspirados em Clean Architecture:

1. **Dominio/dados puros**: tipos, schemas, normalizacao e regras deterministicas; nao acessa React, DOM ou HTTP.
2. **Aplicacao**: hooks e casos de uso que coordenam regras e portas de dados.
3. **Infraestrutura**: `services` HTTP e adaptadores de arquivo/telemetria.
4. **Apresentacao**: paginas, componentes e layout; delega operacoes aos hooks/casos de uso.

A direcao permitida e apresentacao -> aplicacao -> dominio, com infraestrutura injetada ou chamada pela aplicacao. `shared` e `services` nao podem depender de `app` ou `features`. O comando `npm run audit:architecture` verifica essas fronteiras e impede novos arquivos de producao acima de 550 linhas, avisando a partir de 500.

O modulo `features/reports` segue a mesma direcao: `ReportsPage` apenas compoe a tela, `useReportsPage` orquestra estado e consulta, `reportFilters` concentra regras puras e `export/` possui os adaptadores PDF/XLSX. A rota `/relatorios` herda a autorizacao de faturamento (`canAccessReports = canAccessBilling`).

## Estrutura

```text
src/
  app/            # AppContent, appAccess.ts, lazyModules.tsx, appViewMeta
  features/
    auth/ billing/ calculator/ clinics/ dashboard/ events/ legal/
    medicalGroups/ patients/ privacy/ reports/ settings/ tutorials/ users/
  layout/         # Sidebar, ContextualTools, contextualFlows
  services/       # api.ts + *Service.ts
  shared/
    components/   # ui.tsx (barrel), ui/*, Modal, DateInput, ComboboxField, filtros
    export/       # infraestrutura comum de PDF/XLSX
    hooks/ navigation/ privacy/ utils/
    queryKeys.ts  surgeryType.ts  surgeryStatus.ts
  types/
  routes.ts
  styles/
```

Responsabilidades:

| Caminho | Responsabilidade |
| --- | --- |
| `src/services/api.ts` | cliente HTTP centralizado com axios, tratamento comum de erros e auth bearer |
| `src/services/*Service.ts` | contratos por endpoint/modulo |
| `src/app/AppContent.tsx` | composicao de navegacao, permissoes e dominios |
| `src/features/auth/useLoginFlow.ts` | caso de uso de login, identificacao de equipe e reset de senha |
| `src/features/auth/useSessionLifecycle.ts` | expiracao da sessao e hidratacao da licenca medica |
| `src/app/useAppChrome.ts` | dashboard summary, notificacoes e configuracao do sistema |
| `src/routes.ts` | mapeamento entre `AppView` e paths da SPA |
| `src/queryClient.ts` | configuracao global do TanStack Query |
| `src/newRelic.ts` | inicializacao opcional do Browser agent do New Relic |
| `src/shared/queryKeys.ts` | chaves padronizadas de cache |
| `src/shared/components/ui.tsx` | API publica (barrel) das primitivas de UI reutilizadas |
| `src/shared/components/ui/*` | implementacoes coesas das primitivas de UI |
| `src/features/patients/export/*` | schemas puros e adaptadores PDF/XLSX de pacientes |
| `src/features/reports/*` | relatorios: `useReportsPage`, `reportFilters`, `reportData` e `export/` |
| `src/shared/surgeryType.ts` / `surgeryStatus.ts` | tipo e status da cirurgia (mesma regra da API) e opcoes dos filtros |
| `src/shared/navigation/appModules.ts` | titulos, rotulos e icones dos modulos (apresentacao) |
| `src/features/tutorials/*` | missoes Driver.js, narracao e biblioteca de videos |
| `src/features/patients/usePatientFileActions.ts` | estado e ações de anexos isolados do domínio principal |
| `src/features/billing/billingTypes.ts` | contratos puros do faturamento |
| `src/features/billing/billingAnalytics.ts` | filtros, totais e agrupamentos financeiros puros |
| `src/features/billing/billingHistory.ts` | agrupamento por ano/mes e destaques de maior/menor faturamento trimestral |
| `src/features/billing/BillingHistoryPage.tsx` | consulta historica, accordions e arquivos vinculados aos meses |
| `src/features/billing/BillingHistoryInsights.tsx` | dashboard trimestral, graficos e resumos financeiros mensais |
| `src/features/settings/MonitoringPage.tsx` | consulta paginada e limpeza dos logs tecnicos da clinica |
| `src/layout/contextualFlows.ts` | conteudo do menu contextual "Como usar" por tela |
| `src/shared/utils/dateFormatters.ts` | conversões e validações de datas sem dependência visual |
| `src/types/*` | contratos de domínio separados, reexportados por `src/types.ts` |
| `src/shared/components/ErrorBoundary.tsx` | fallback visual para erros inesperados |
| `src/layout` | App shell, sidebar, topbar e navegacao global |

## Rotas e navegacao

Rotas publicas:

| Path | Uso |
| --- | --- |
| `/` | login (selecao de clinica e equipe) ou redirecionamento para dashboard |
| `/reset-password?token=...` | confirmacao de reset de senha |
| `/termos-de-uso` | Termos de Uso |
| `/politica-de-privacidade` | Politica de Privacidade |

Rotas internas (`src/routes.ts`; acesso calculado em `src/app/appAccess.ts` e distribuído às telas autenticadas por
`AppAccessProvider`/`useAppAccess()` em `src/app/AppAccessContext.tsx`, sem fallback permissivo fora do provider):

| Path | View interna | Quem ve |
| --- | --- | --- |
| `/dashboard` | `dashboard` | quem tem a licenca `Dashboard.Visualizar` (medico sempre) |
| `/usuarios` | `users` | Administrador, SuperAdministrador e Equipe, com modulo `usuarios` |
| `/meu-cadastro` | `profile` | Medico e Paciente |
| `/pacientes` | `patients` | licenca `Pacientes.Visualizar` (medico sempre) e modulo `pacientes`; Paciente e equipe sem operador em leitura |
| `/auditoria-pacientes` | `patientAudit` | Administrador e SuperAdministrador, com acesso a `/pacientes` |
| `/faturamento-medico` | `billing` | Administrador, SuperAdministrador, Medico, Controller e Equipe com modulo `faturamento` |
| `/historico-faturamento` | `billingHistory` | mesmas regras do faturamento |
| `/relatorios` | `reports` | mesmas regras do faturamento |
| `/tutoriais-interativos` | `tutorials` | qualquer sessao |
| `/grupos-medicos` | `medicalGroups` | Administrador, SuperAdministrador e Controller, com modulo `grupos-medicos` |
| `/agenda` | `agenda` | todos os perfis com modulo `agenda` |
| `/opcoes` | `settings` | todos os perfis, exceto Paciente; abas administrativas so para Administrador e SuperAdministrador (Sessoes ativas: so SuperAdministrador); `/configuracoes` permanece como alias legado |
| `/clinicas` | `clinics` | Administrador (propria clinica) e SuperAdministrador |

O SuperAdministrador ignora o plano `Parcial` na interface; os demais perfis so veem modulos contratados.
A acao de inativar pacientes (`DELETE /api/pacientes/{id}`, que na API inativa e preserva o prontuario) aparece apenas para Administrador e SuperAdministrador, alinhada a API. O mesmo perfil ve o filtro "Situacao do cadastro" (`situacao=ativos|inativos|todos`) e a acao "Reativar" em pacientes com `inativado = true`.

`useRouteView` sincroniza URL, permissoes e view ativa. Se a rota nao for permitida para o perfil atual, a aplicacao redireciona para uma view valida.

Formularios com rota propria (#202): pacientes, usuarios e grupos medicos usam `<base>/novo` (cadastro) e `<base>/<id>`
(edicao/visualizacao), por exemplo `/pacientes/novo` e `/pacientes/42`. A URL e a fonte de verdade de `moduleMode` e do
registro aberto (`parseModuleRoute`/`getFormPath` em `src/routes.ts`); por isso voltar/avancar, recarregar e link compartilhado
reabrem a mesma tela. Regras:

- a sub-rota herda a permissao do modulo; segmento invalido (`/pacientes/abc`, `/pacientes/0`, `/agenda/novo`) e rota
  desconhecida e cai no fallback;
- `<base>/novo` exige tambem permissao de criar (`canCreatePatients`, `canCreateUsers`); sem ela abre a lista do modulo, antes de renderizar o formulario;
- o formulario e aberto uma vez por rota por `useFormRouteSync`; se o registro da URL nao puder ser carregado, volta para a
  lista com o erro (nunca deixa um formulario vazio numa URL de edicao);
- troca de clinica e logout navegam para o painel e limpam o cache; a API continua sendo a barreira de acesso ao registro;
- `/meu-cadastro` segue sendo o proprio formulario do usuario logado;
- `public/staticwebapp.config.json` aplica `noindex` e `no-cache` tambem em `/pacientes/*`, `/usuarios/*` e `/grupos-medicos/*`.

## Autenticacao, reset e sessao

`useAuthSession` controla a sessao do usuario:

- o token JWT fica apenas em memoria do React; nunca em `localStorage`/`sessionStorage`
- o hook remove `hemodinks.session` legado do `localStorage` ao iniciar
- ao recarregar a pagina, `POST /api/session/restaurar` recupera a sessao pelo cookie `HttpOnly` quando ela ainda esta ativa no servidor
- `POST /api/session/renovar` (ou `/renovar-equipe`) renova o JWT antes do vencimento; `/api/session/atividade` registra interacao local no maximo uma vez por minuto; abas compartilham sinais via BroadcastChannel e Web Locks
- `POST /api/session/sair` revoga a sessao; trocar de clinica (`/api/session/selecionar-clinica`) limpa o `queryClient`

Fluxos suportados:

- contexto do login por `POST /api/users/login-context` e login por `POST /api/users/authenticate`
- identificacao do operador da equipe por `POST /api/equipe-auth/identificar` (selecao ou PIN)
- verificacao em duas etapas (#150): com MFA ativo, `/api/users/authenticate` devolve so `mfaDesafio`
  (`token`, `expiraEm`, 5 min); `MfaVerificationScreen` pede o codigo de 6 digitos do aplicativo ou um codigo de
  recuperacao e `POST /api/users/authenticate/mfa` abre a sessao como o login comum. O desafio expira no front
  junto com o prazo da API; `401` mantem o desafio (ate 5 tentativas na API) e limpa o codigo digitado
- senha temporaria concluida por `POST /api/users/password/temporary/complete`
- troca de e-mail com confirmacao (`/api/users/email/change*`): codigo de 6 digitos enviado ao novo endereco
  (valido por 10 min, uso unico); 5 erros invalidam a solicitacao (`409 email_confirmation_attempts_exceeded`) e
  o fluxo volta para a senha atual (#322)
- ao confirmar o codigo, a API revoga todas as sessoes e, em requisicao confiavel (`withCredentials` +
  `X-Session-Refresh`), grava o cookie de uma sessao nova so para o titular (`sessionRenewed: true`); o front a
  obtem por `/api/session/restaurar` e o usuario continua conectado, com a mesma senha. Sem renovacao, volta ao
  login com "novo email e a mesma senha" (#286)
- reset por email via `POST /api/users/password/reset`
- confirmacao por token via `POST /api/users/password/reset/confirm`
- troca obrigatoria de senha quando `precisaTrocarSenha=true`
- troca voluntaria de senha dentro de `SystemSettingsPage`

O fluxo `/reset-password` gera `Idempotency-Key` no cliente para tornar o retry seguro no endpoint de confirmacao.

## Configuracao global de dados

Configuracao padrao em `src/queryClient.ts`:

- `staleTime`: 30 segundos
- `gcTime`: 5 minutos
- `refetchOnWindowFocus`: false
- `queries.retry`: 1
- `mutations.retry`: 0

Queries padronizadas em `src/shared/queryKeys.ts`:

- `systemSettings`
- `dashboardSummary`
- `dashboardNotifications`
- `users`
- `medicalUsers`
- `medicalGroups`
- `pacientes`
- `pacienteObservacoes`
- `hospitais`
- `convenios`
- `opmeFornecedores`
- `cbhpm`

Observacoes:

- invalidacoes devem usar `queryKeys`, nunca arrays soltos
- `useAppChrome` mantem `systemSettings` com `staleTime` de 5 minutos e leitura sem token
- a tela de faturamento usa query propria (`billingRecords`) porque agrega todas as paginas de `GET /api/faturamentos-medicos`
- o historico reutiliza os registros agregados de faturamento e mantem uma query separada (`billingHistoryFiles`) para documentos mensais, ambas com `staleTime` de 30 segundos

## Modulos

### Dashboard

Arquivos principais:

- `src/features/dashboard/DashboardPage.tsx`
- `src/app/useAppChrome.ts`

Responsabilidades:

- cards de resumo
- contadores operacionais
- notificacoes do dashboard
- integracao com agenda e observacoes nao lidas
- ordenacao local de modulos do painel via `localStorage`

### Usuarios e meu cadastro

Arquivos principais:

- `src/features/users/useUsersDomain.ts`
- `src/features/users/useUserList.ts`
- `src/features/users/useUserForm.ts`
- `src/features/users/UserList.tsx`
- `src/features/users/UserForm.tsx`

Responsabilidades:

- CRUD administrativo de usuarios
- autoedicao em `/meu-cadastro`
- foto de perfil por `GET /api/users/{id}/foto-perfil`
- upload e exclusao de documentos do cadastro medico
- troca de senha do usuario autenticado

### Pacientes

Arquivos principais:

- `src/features/patients/usePatientsDomain.ts`
- `src/features/patients/usePatientList.ts`
- `src/features/patients/usePatientForm.ts`
- `src/features/patients/usePatientLookups.ts`
- `src/features/patients/useCbhpmLookup.ts`
- `src/features/patients/PatientObservacoesModal.tsx`
- `src/features/patients/usePatientExport.ts` e `export/`

Responsabilidades:

- listagem, busca, filtros e paginacao
- formulario clinico/administrativo
- convenios, hospitais, fornecedores OPME e medicos como lookups
- procedimentos CBHPM e procedimentos associados
- upload de arquivos do paciente
- observacoes com resposta e marcacao de leitura
- filtros por tipo da cirurgia e status da cirurgia (`statusCirurgia`: Todas / Consolidadas / Não consolidadas), enviados a API
- indicador do status no cadastro: consolidada quando a data da consolidacao esta preenchida
- exportacao XLSX/PDF da listagem e da ficha

### Faturamento medico

Arquivos principais:

- `src/features/billing/BillingPage.tsx`
- `src/features/billing/BillingHistoryPage.tsx`
- `src/features/billing/BillingHistoryInsights.tsx`
- `src/features/billing/billingHistory.ts`
- `src/features/billing/billingAnalytics.ts`
- `src/services/billingService.ts`

Responsabilidades:

- ler `GET /api/faturamentos-medicos`
- agregar todos os resultados por filtro
- transformar dados de pacientes em indicadores financeiros
- detalhar cirurgia, glosa, anexos, procedimento e checklist
- organizar o historico por ano e pelos 12 meses da data de atendimento
- manter somente um accordion mensal aberto por vez
- exibir, no mes aberto, total bruto, glosas, liquido, atendimentos pagos e pendentes
- calcular o maior e o menor faturamento de cada trimestre por ano; empates usam a quantidade de registros como criterio secundario
- aplicar verde claro ao maior mes e vermelho claro ao menor mes do trimestre, tanto no dashboard quanto no accordion correspondente
- alternar entre as abas `Historico` e `Graficos`, com selecao do ano analisado
- apresentar grafico de barras com faturamento mensal e grafico circular com participacao trimestral no total anual
- fornecer tooltips por mouse e teclado com ano, mes, trimestre, valor e percentual
- listar, enviar, baixar e excluir arquivos associados ao ano/mes; envio e exclusao dependem de perfil administrativo ou controller

Os graficos sao implementados sem biblioteca externa. As barras usam HTML/CSS e o grafico circular usa setores SVG com `strokeDasharray`, permitindo que toda a fatia seja interativa. Trimestres zerados permanecem consultaveis pela legenda, mas nao criam uma fatia invisivel. Os dados exibidos sao derivados dos mesmos `BillingRecord` usados pela tabela, evitando divergencia entre indicadores, graficos e detalhamento.

### Relatorios

Arquivos principais:

- `src/features/reports/ReportsPage.tsx`, `useReportsPage.ts`, `reportFilters.ts`, `reportData.ts`
- `src/features/reports/export/*`

Responsabilidades:

- carregar a base de faturamento (`loadBillingPatients`) com tipo e status da cirurgia enviados a API
- filtros combinados (periodo, medico, convenio, hospital, procedimento, situacao, tipo e status da cirurgia)
- resumo, lista detalhada e exportacao PDF/XLSX com a linha de contexto dos filtros

### Clinicas e equipes

- `src/features/clinics/*`: CRUD de clinicas (SuperAdministrador), dados da propria clinica (Administrador), plano, modulos, identidade visual e equipes (`/api/platform/clinicas/*`). O painel de usuarios online saiu daqui e foi para Opcoes > Sessoes ativas (#280)

### Tutoriais, ajuda e calculadora

- `src/features/tutorials/*`: 15 missoes Driver.js (12 com video, 3 so guiadas) e biblioteca em `/tutoriais-interativos` (ver `TUTORIALS.md`)
- `src/layout/ContextualTools.tsx` e `contextualFlows.ts`: ajuda "Como usar" e calculadora

### LGPD

- `src/features/legal/*` e `src/features/privacy/*`: aceite dos termos (`/api/legal-acceptances/current`), preferencias de privacidade e consentimento de analise antes do New Relic

### Grupos medicos

Arquivos principais:

- `src/features/medicalGroups/useMedicalGroupsDomain.ts`
- `src/features/medicalGroups/MedicalGroupsPage.tsx`

Responsabilidades:

- CRUD de grupos medicos
- uso de medicos disponiveis por escopo
- apoio a notificacoes da agenda

### Agenda e notificacoes

Arquivo principal:

- `src/features/events/AgendaPage.tsx`

Responsabilidades:

- visoes mensal, semanal e lista (`agendaViews.ts`), com eventos de dia inteiro
- CRUD de eventos e envio de e-mail do evento (`/api/events/{id}/email-notification`)
- notificacao para usuario, perfil medico, usuarios especificos e grupos medicos
- contadores de notificacao nao lida
- marcacao de notificacoes da agenda como lidas

### Opcoes, tema e monitoramento

Arquivos principais:

- `src/features/settings/OptionsPage.tsx`
- `src/features/settings/SystemSettingsPage.tsx`
- `src/features/settings/MonitoringPage.tsx`
- `src/features/settings/ActiveSessionsPanel.tsx`
- `src/features/settings/ConvenioRulesPanel.tsx` (regras, dias de recurso e precos do convenio escolhido)
- `src/features/settings/SurgeryReadinessSettingsPanel.tsx`
- `src/shared/hooks/useThemePreference.ts`
- `src/services/monitoringService.ts`

Responsabilidades:

- navegacao interna entre `Configuracoes` e `Monitoramento`
- tema claro/escuro, com tema escuro como fallback inicial quando ainda nao existe `hemodinks.theme` no `localStorage`
- persistencia da escolha explicita do usuario, inclusive do tema claro
- troca de senha
- verificacao em duas etapas (`MfaSettingsPanel`, so Administrador e SuperAdministrador, dentro de
  `Configuracoes`): ativar mostra o QR code (`MfaQrCode`, `qrcode-generator` sem dependencias, gerado no navegador), a chave e o link `otpauth://`, pede
  codigo e senha atual e mostra os 10 codigos de recuperacao uma unica vez. Ativar troca a `SecurityVersion`;
  com `sessionRenewed` o app restaura a sessao nova (mesmo handover da troca de e-mail) e os codigos sobrevivem
  ao remount num registro em memoria (`identityChange.ts`, limpo no logout). Sem renovacao, o novo login so e
  pedido depois de "Ja guardei os codigos". Desativar exige senha e codigo
- consulta paginada dos erros tecnicos da clinica, com 25 registros por pagina
- eventos de seguranca (`/api/monitoramento/seguranca`)
- aba `Convenios` (`?aba=convenios`), so Administrador e SuperAdministrador (#515): dias para recurso de glosa por convenio (1 a 365 ou vazio), salvos com `PUT /api/convenios/{id}/prazo-recurso-glosa`. O cadastro do paciente tem o grupo `Recurso de glosa` (data da glosa, prazo e envio; prazo vazio e calculado pela API com os dias do convenio, e trocar a data da glosa limpa o prazo). O painel mostra `Prazos de recurso de glosa` (vencidos e vencendo em ate 7 dias, campos `glosasPrazo*` do resumo) e a central de avisos trata `tipo = PrazoRecursoGlosa` como pendencia que abre o paciente
- grupo `Clinica` de `Configuracoes` (so Administrador e SuperAdministrador, #519): `Pendencias antes da cirurgia` define a janela (1 a 30 dias, padrao 7) e se OPME e ao menos um documento anexado sao exigidos (a guia e sempre exigida). O painel mostra `Antes da cirurgia` (campos `pendenciasCirurgia*` do resumo; cirurgias da agenda vinculadas a paciente, abre a ficha) e a central de avisos trata `tipo = PendenciaCirurgia` como pendencia agregada que leva ao painel
- aba `A receber` do `/historico-faturamento` (#516): `GET /api/faturamentos-medicos/a-receber` (mesmos perfis do faturamento; recorte de clinica, medico ou equipe pela API). Mostra faixas 0-30/31-60/61-90/90+ dias desde a consolidacao, previsao de entrada (prazo medio de pagamento do convenio em 12 meses; com menos de `minimoPagamentos` usa a media da clinica, sem historico fica `Sem previsao`) e tabela por convenio; o texto da regra aparece na tela. Os filtros do historico nao se aplicam a esta aba
- pago x combinado (#541 da API): `GET /api/faturamentos-medicos/pago-x-combinado?modelo=` (hook `useAgreedValues`, uma consulta por modelo, cruzada por `pacienteId` com os registros da tela; perfis Administrador, Medico, Controle e SuperAdministrador, a Equipe nao consulta). Modelos: `percentual-por-convenio` (maior preco a 100%, demais com o percentual do convenio) e `soma-integral`. Textos, situacoes e somas em `features/billing/agreedValue.ts`; o selo `Calculo: ...` mostra o modelo e se ele e o padrao da clinica. O filtro `Modelo de calculo` vale so na consulta; o padrao muda em `Opcoes -> Convenios` (`PUT .../configuracao`, `PUT .../convenios/{id}/percentual`, precos em `/api/convenios-procedimentos-precos`). Trocar modelo, percentual ou preco recalcula tambem as cirurgias antigas. No XLSX sao colunas; no PDF, tabela propria
- conciliacao pelo demonstrativo do convenio (#518): botao `Importar demonstrativo` nos resultados do `/faturamento-medico` (Administrador, SuperAdministrador e Controle; prop `canReconcile`). Envia o XML TISS ou CSV (modelo para baixar no dialogo) para `POST /api/faturamentos-medicos/conciliacao/previa` (nao grava) e, apos confirmar, para `/confirmar` com o mesmo arquivo; mostra resumo e situacao por linha (pago, pago com glosa, glosa total, ja conciliado, sem correspondencia, ambiguo, duplicado, invalido) e invalida `billingRecords`
- painel `Indicadores` (#517): a resposta de `/api/faturamentos-medicos/indicadores` traz `convenios` (cirurgias, faturado, glosado, taxa de glosa e dias medios ate receber por convenio; soma igual ao total). A tabela `Por convenio` ordena por qualquer coluna (vazios sempre no fim) e marca com o rotulo `Maior glosa` os 3 convenios de maior taxa
- motivos de glosa (#517, fase 2): o grupo `Recurso de glosa` do paciente tem `Motivo da glosa` (lista de `GET /api/motivos-glosa/`, query `motivosGlosa`; texto novo segue sem id e a API cadastra na clinica ao salvar; a lista e invalidada apos salvar). O payload envia `motivoGlosaId` e `motivoGlosa` (vazio limpa). O painel `Indicadores` mostra `Glosa por motivo` (campo `motivosGlosa`)
- cores dos indicadores (`shared/components/indicatorTone`): tom com rotulo em texto (`Otimo`, `Na media`, `Atencao`, `Critico`), tokens `--tone-good` (verde), `--tone-average` (amarelo), `--tone-warning` (laranja) e `--tone-bad` (vermelho) em `styles/base.css`, com variantes do tema escuro; no estilo neutro o cartao fica neutro e a cor fica no filete, icone e ponto. Painel: dias ate 30 verde, 31-60 amarelo, acima vermelho; glosa ate 3% verde, ate 7% amarelo, acima vermelho; cirurgias so vermelho se zero. A receber: faixas e previsao por periodo (30/60/90 dias; acima de 90 ou previsao vencida em vermelho) e selo no prazo medio por convenio
- adicionar a minha agenda (#416): evento da agenda vinculado a paciente (e nao concluido) tem `Adicionar a minha agenda` com `.ics` (gerado no navegador, `calendarExport.ts`) e link do Google Agenda preenchido. Conteudo minimo: `Cirurgia — iniciais`, data/hora (UTC; dia inteiro com fim exclusivo) e hospital; nunca titulo, descricao, nome, CPF ou diagnostico. Iniciais e hospital vem de `GET /api/pacientes/{id}` ao abrir as opcoes, so para quem acessa Pacientes; sem acesso ou com falha sai so `Cirurgia`. Sem feed `.ics` assinado (custo zero; alteracoes nao sincronizam)
- mensagem no WhatsApp (#417): `WhatsApp` na ficha (paciente salvo) e `WhatsApp do paciente` no evento da agenda vinculado abrem `PatientWhatsappDialog`, que monta `https://wa.me/55<telefone>?text=<encodeURIComponent>` no aparelho de quem envia (sem WhatsApp Business API; custo zero). Contrato: `GET /api/mensagens-whatsapp` -> `{ preOperatorio, posOperatorio, lembreteConsulta }` (Adm, Med, Ctrl, SA, Eq; query `mensagensWhatsapp`); `PUT` com os tres (Adm/SA, `Opcoes -> Configuracoes -> Clinica`; vazio volta ao padrao); `POST /api/pacientes/{id}/whatsapp` (204/404) so registra `paciente.whatsapp-link` na trilha, sem texto, ao clicar em `Abrir no WhatsApp`. Variaveis: `{primeiroNome}`, `{data}`, `{hora}`, `{hospital}` (vazia vira `a definir`); nunca diagnostico, procedimento, CPF ou nome completo. Telefone invalido (ou com DDI diferente de 55) desabilita o envio. Perfil Paciente nao ve o botao (`canSendPatientWhatsapp`)
- abas (`shared/components/styles/tab-tints.css`): padrao unico sublinhado para Historico, Opcoes e ficha do paciente; cada aba define `--tab-tint` com token (`--teal`, `--amber`, `--blood`, `--hue-blue`, `--hue-violet`, `--hue-sky`); no estilo neutro a cor fica so no icone e no filete da aba ativa. Checklist do faturamento: com glosa, `Dados da glosa` lista como pendencia cada campo em branco (data, prazo, envio do recurso, motivo); em branco nunca impede salvar a ficha
- aba `Sessoes ativas`, so para SuperAdministrador (`ActiveSessionsPanel`, `GET /api/platform/sessoes-ativas`, atualiza a cada 60 s): status verde para quem esta online e laranja para quem esteve online nas ultimas `janelaRecenteHoras` (8 h, campo `recentes`); sem `recentes` (API anterior ao #331), mostra so os online
- exibicao de modulo, descricao, timestamp, metodo, linha, usuario, operacao de banco, request ID e fluxo de classes
- exibicao opcional da query relacionada dentro de `details`
- atualizacao manual da listagem e limpeza confirmada dos logs atuais; novos erros continuam sendo registrados

## PWA (instalação e service worker)

O front é instalável (#206): `public/manifest.webmanifest` (standalone, `start_url`/`scope` `/`, ícones 192/512 e
maskable em `public/icons/`) e metas de iOS no `index.html` (`apple-touch-icon`, `apple-mobile-web-app-*`).

`public/sw.js` (sem biblioteca) é registrado por `src/registerServiceWorker.ts` só no build de produção, após o `load`;
falha de registro não afeta o app. Ele faz cache **apenas** de `/assets/*` (arquivos com hash, imutáveis), do próprio
origin, GET, sem query string, sem `no-store`/`private` e com `Content-Type` de script, CSS, imagem ou fonte (um HTML
de fallback do SPA para um asset que sumiu após deploy nunca é guardado). Ficam de fora, sempre pela rede: API
(qualquer origin ou `/api/*`), HTML e navegações (o `index.html` segue sem cache e o aviso de nova versão continua
funcionando), ícones (sem hash), tutoriais, `sw.js`, manifest e terceiros (New Relic). Não há dado de paciente, sessão ou clínica no Cache
Storage; por isso logout e troca de clínica não precisam limpá-lo. Caches antigos do próprio app são removidos ao
ativar uma nova versão do worker (`CACHE_NAME` em `sw.js`); limite de 80 entradas. Não há modo offline.
A CSP não mudou (`worker-src 'self' blob:`, `manifest-src 'self'`). Testes: `src/pwa.test.ts`.

## Observabilidade

Arquivos:

- `src/newRelic.ts`
- `src/errorReporting.ts` (registro leve de erros, sem importar o agente)
- `src/telemetryPrivacy.ts` (sanitizacao e regras de `obfuscate`)

Variaveis reconhecidas:

```text
VITE_APP_ENV
VITE_APP_VERSION
VITE_NEW_RELIC_ACCOUNT_ID
VITE_NEW_RELIC_AGENT_ID
VITE_NEW_RELIC_APPLICATION_ID
VITE_NEW_RELIC_BEACON
VITE_NEW_RELIC_ERROR_BEACON
VITE_NEW_RELIC_LICENSE_KEY
VITE_NEW_RELIC_TRUST_KEY
```

Comportamento:

- `src/main.tsx` tenta subir New Relic antes do bootstrap do React
- sem as envs completas, as integracoes ficam desativadas sem bloquear o app

Erros JavaScript (#262), so apos consentimento de analise:

- origens: `ErrorBoundary.componentDidCatch`, `createRoot({ onUncaughtError })`, `window` `error` e
  `unhandledrejection`; o mesmo objeto de erro e enviado uma vez so. `onCaughtError` e `onRecoverableError`
  tambem sao sobrescritos para o React nao mandar a mensagem crua ao console
- o envio usa `noticeError` com `sanitizedErrorForTelemetry`: nome reduzido por `privateErrorSummary`, sem
  mensagem livre (mensagens de API podem trazer dado de paciente) e so os frames da stack, sem origem,
  query ou hash; atributo `source` indica a origem
- a captura automatica do agente (mensagem crua) e descartada no `setErrorHandler`; so passa erro sanitizado
- `obfuscate` (`TELEMETRY_OBFUSCATE_RULES`) remove URL (inclusive `data:`/`blob:`), `Bearer`/JWT, e-mail, GUID e CPF de qualquer payload
- revogar o consentimento para o envio imediatamente e remove os listeners; o agente sai ao recarregar
- alerta de taxa de erro JS fica no New Relic (fora do repositorio)

## UI, acessibilidade e responsividade

`src/shared/components/Modal.tsx` padroniza:

- `role="dialog"`
- `aria-modal="true"`
- fechamento por `ESC`
- clique no backdrop
- foco inicial
- restauracao de foco ao fechar

Pontos acompanhados por teste:

- ausencia de scroll horizontal global em `360px`, `390px` e `768px`
- formularios longos
- agenda em mobile
- modais principais
- telas autenticadas mais criticas
- contraste WCAG 2 AA no tema escuro, incluindo acoes globais e estados selecionados
- tooltips dos graficos acessiveis por mouse, foco de teclado e rotulos para tecnologia assistiva
- conteudo contextual de `Como usar` para Historico, Graficos e Monitoramento

O tema escuro usa tons de acao mais fechados para manter contraste minimo de `4.5:1` em textos pequenos. Os setores do grafico circular possuem pontos focaveis, e as barras mensais tambem entram na ordem de tabulacao.

### Ajuda contextual "Como usar"

`src/layout/ContextualFlowDrawer.tsx` renderiza uma gaveta de ajuda conforme a `AppView` ativa. O conteudo declarativo fica em `src/layout/contextualFlows.ts`, separado dos componentes funcionais para permitir revisao e teste sem acoplar regras de interface.

Na view `billingHistory`, a ajuda cobre consulta mensal, destaques trimestrais, graficos/tooltips e arquivos. Na view `settings`, cobre tema, senha, consulta do monitoramento e limpeza de logs. O drawer mantem somente um topico aberto por vez e pode apresentar missoes interativas quando a tela possui tutorial registrado.

## Contratos de API usados pelo front

Base URL:

```text
VITE_API_URL
```

Fallback local:

```text
http://localhost:5000
```

Endpoints consumidos (extraidos de `src/services` e `src/features`):

| Area | Metodo | Path |
| --- | --- | --- |
| Sessao | `POST` | `/api/session/atividade` |
| Sessao | `POST` | `/api/session/renovar` |
| Sessao | `POST` | `/api/session/renovar-equipe` |
| Sessao | `POST` | `/api/session/restaurar` |
| Sessao | `POST` | `/api/session/sair` |
| Sessao | `POST` | `/api/session/selecionar-clinica` |
| Usuarios e autenticacao | `GET` | `/api/users` |
| Usuarios e autenticacao | `POST` | `/api/users` |
| Usuarios e autenticacao | `POST` | `/api/users/authenticate` |
| Usuarios e autenticacao | `POST` | `/api/users/authenticate/mfa` |
| Usuarios e autenticacao | `POST` | `/api/users/email/change` |
| Usuarios e autenticacao | `POST` | `/api/users/email/change/cancel` |
| Usuarios e autenticacao | `POST` | `/api/users/email/change/confirm` |
| Usuarios e autenticacao | `POST` | `/api/users/login-context` |
| Usuarios e autenticacao | `GET` | `/api/users/me/mfa` |
| Usuarios e autenticacao | `POST` | `/api/users/me/mfa/configuracao` |
| Usuarios e autenticacao | `POST` | `/api/users/me/mfa/ativacao` |
| Usuarios e autenticacao | `POST` | `/api/users/me/mfa/desativacao` |
| Usuarios e autenticacao | `POST` | `/api/users/password/reset` |
| Usuarios e autenticacao | `POST` | `/api/users/password/reset/confirm` |
| Usuarios e autenticacao | `POST` | `/api/users/password/temporary/complete` |
| Usuarios e autenticacao | `GET` | `/api/users/{id}` |
| Usuarios e autenticacao | `PUT` | `/api/users/{id}` |
| Usuarios e autenticacao | `DELETE` | `/api/users/{id}` |
| Usuarios e autenticacao | `POST` | `/api/users/{id}/arquivos` |
| Usuarios e autenticacao | `DELETE` | `/api/users/{id}/arquivos/{id}` |
| Usuarios e autenticacao | `GET` | `/api/users/{id}/arquivos/{id}/download` |
| Usuarios e autenticacao | `GET` | `/api/users/{id}/foto-perfil` |
| Usuarios e autenticacao | `PUT` | `/api/users/{id}/password` |
| Usuarios e autenticacao | `PUT` | `/api/users/{id}/password/reset` |
| Equipes | `POST` | `/api/equipe-auth/identificar` |
| Equipes | `PUT` | `/api/equipe-auth/pin` |
| Equipes | `GET` | `/api/equipes` |
| Clinicas (plataforma) | `GET` | `/api/platform/clinicas` |
| Clinicas (plataforma) | `POST` | `/api/platform/clinicas` |
| Clinicas (plataforma) | `GET` | `/api/platform/clinicas/{id}` |
| Clinicas (plataforma) | `PUT` | `/api/platform/clinicas/{id}` |
| Clinicas (plataforma) | `DELETE` | `/api/platform/clinicas/{id}` |
| Clinicas (plataforma) | `GET` | `/api/platform/clinicas/{id}/equipes` |
| Clinicas (plataforma) | `GET` | `/api/platform/clinicas/{id}/equipes/usuarios` |
| Clinicas (plataforma) | `PUT` | `/api/platform/clinicas/{id}/equipes/{id}` |
| Clinicas (plataforma) | `POST` | `/api/platform/clinicas/{id}/equipes/{id}/membros` |
| Clinicas (plataforma) | `DELETE` | `/api/platform/clinicas/{id}/equipes/{id}/membros/{id}` |
| Clinicas (plataforma) | `POST` | `/api/platform/clinicas/{id}/equipes/{id}/operadores/{id}/pin` |
| Clinicas (plataforma) | `GET` | `/api/public/clinicas` |
| Clinicas (plataforma) | `GET` | `/api/public/clinicas/{slug}/foto` |
| Sessoes ativas e recentes nas ultimas 8 h (plataforma, SuperAdministrador) | `GET` | `/api/platform/sessoes-ativas` |
| Identidade visual | `GET` | `/api/configuracoes-sistema/current` |
| Identidade visual | `GET` | `/api/configuracoes-sistema/current/foto-empresa` |
| LGPD | `GET` | `/api/legal-acceptances/current` |
| LGPD | `POST` | `/api/legal-acceptances/current` |
| LGPD | `GET` | `/api/privacy-preferences/current` |
| LGPD | `PUT` | `/api/privacy-preferences/current` |
| Licenca | `GET` | `/api/licencas/current` |
| Dashboard | `GET` | `/api/dashboard/notifications` |
| Dashboard | `GET` | `/api/dashboard/summary` |
| Pacientes e cirurgias | `GET` | `/api/pacientes` |
| Pacientes e cirurgias | `POST` | `/api/pacientes` |
| Pacientes e cirurgias | `GET` | `/api/pacientes/{id}` |
| Pacientes e cirurgias | `PUT` | `/api/pacientes/{id}` |
| Pacientes e cirurgias | `DELETE` | `/api/pacientes/{id}` (inativa) |
| Pacientes e cirurgias | `POST` | `/api/pacientes/{id}/reativacao` |
| Pacientes e cirurgias | `POST` | `/api/pacientes/{id}/arquivos` |
| Pacientes e cirurgias | `DELETE` | `/api/pacientes/{id}/arquivos/{id}` |
| Pacientes e cirurgias | `GET` | `/api/pacientes/{id}/arquivos/{id}/download` |
| Pacientes e cirurgias | `GET` | `/api/pacientes/{id}/observacoes` |
| Pacientes e cirurgias | `POST` | `/api/pacientes/{id}/observacoes` |
| Pacientes e cirurgias | `POST` | `/api/pacientes/{id}/observacoes/marcar-lidas` |
| Pacientes e cirurgias | `GET` | `/api/auditoria-clinica?recurso=paciente&recursoId={id}` (Administrador/SuperAdministrador; secao "Trilha de auditoria" da ficha, carregada so ao abrir) |
| Faturamento medico | `GET` | `/api/faturamentos-medicos` |
| Faturamento medico | `GET` | `/api/faturamentos-medicos/historico/arquivos` |
| Faturamento medico | `DELETE` | `/api/faturamentos-medicos/historico/arquivos/{id}` |
| Faturamento medico | `GET` | `/api/faturamentos-medicos/historico/arquivos/{id}/download` |
| Faturamento medico | `POST` | `/api/faturamentos-medicos/historico/{id}/{id}/arquivos` |
| Grupos medicos | `GET` | `/api/grupos-medicos` |
| Grupos medicos | `POST` | `/api/grupos-medicos` |
| Grupos medicos | `GET` | `/api/grupos-medicos/medicos` |
| Grupos medicos | `GET` | `/api/grupos-medicos/{id}` |
| Grupos medicos | `PUT` | `/api/grupos-medicos/{id}` |
| Grupos medicos | `DELETE` | `/api/grupos-medicos/{id}` |
| Agenda | `GET` | `/api/events` |
| Agenda | `POST` | `/api/events` |
| Agenda | `GET` | `/api/events/medical-users` |
| Agenda | `GET` | `/api/events/notification-recipients` |
| Agenda | `POST` | `/api/events/notifications/mark-read` |
| Agenda | `PUT` | `/api/events/{id}` |
| Agenda | `DELETE` | `/api/events/{id}` |
| Agenda | `POST` | `/api/events/{id}/complete` |
| Agenda | `GET` | `/api/events/{id}/email-notification` |
| Agenda | `POST` | `/api/events/{id}/email-notification` |
| Catalogos (lookups) | `GET` | `/api/cbhpm` |
| Catalogos (lookups) | `GET` | `/api/convenios` |
| Opcoes · Convenios | `PUT` | `/api/convenios/{id}/prazo-recurso-glosa` |
| Pago x combinado | `GET` | `/api/faturamentos-medicos/pago-x-combinado` |
| Opcoes · Convenios | `GET`, `PUT` | `/api/faturamentos-medicos/pago-x-combinado/configuracao` |
| Opcoes · Convenios | `PUT` | `/api/faturamentos-medicos/pago-x-combinado/convenios/{id}/percentual` |
| Opcoes · Convenios | `GET`, `POST`, `PUT`, `DELETE` | `/api/convenios-procedimentos-precos` |
| Opcoes · Configuracoes | `GET` | `/api/pendencias-cirurgia/configuracao` |
| Opcoes · Configuracoes | `PUT` | `/api/pendencias-cirurgia/configuracao` |
| Catalogos (lookups) | `GET` | `/api/hospitais` |
| Catalogos (lookups) | `GET` | `/api/opme` |
| Opcoes e monitoramento | `GET` | `/api/monitoramento/erros` |
| Opcoes e monitoramento | `DELETE` | `/api/monitoramento/erros` |
| Opcoes e monitoramento | `GET` | `/api/monitoramento/seguranca` |
| Infraestrutura | `GET` | `/api/warmup` |

`systemSettingsService.updateSystemSettings` ainda chama `PUT /api/configuracoes-sistema/current`, que a API nao
expoe mais; a funcao nao e usada pela interface (nome e foto pertencem a clinica, em `/api/platform/clinicas/{id}`).

## Convencoes de manutencao

- use `queryKeys` para qualquer cache novo
- centralize chamadas HTTP em `src/services`
- preserve imports pesados em `import()` quando o uso for eventual
- mantenha labels e `aria-label` em controles interativos
- ao adicionar rota nova, atualize `src/routes.ts`, `src/app/appAccess.ts`, `README.md` e este documento
- nao implemente regra diferente da API para o mesmo requisito (ex.: `surgeryStatus.ts` espelha a derivacao do backend)
- ao mexer em faturamento, pacientes ou agenda, rode E2E

## Checklist para mudancas grandes

```powershell
npm run verify
npm run budget
npm run test:e2e
npm run test:e2e:responsive
npm run audit:a11y
npm run analyze
npm run audit:lighthouse
```
