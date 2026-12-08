# Deploy do Hemodinks Front

Frontend React/Vite publicado como SPA. O build final fica em `dist` e toda rota publicada precisa reescrever para `/index.html`.

## Ambientes e URLs

| Ambiente | URL |
| --- | --- |
| Local | `http://localhost:5173` |
| Producao | `https://hemodinks.gestao-saude.tec.br` |
| Homologacao | `https://hemodinks-homologacao.gestao-saude.tec.br` (Vercel, projeto `hemodinks-front-confirmation`) |
| API producao | Azure Container Apps (`hemodinks-api-prod`, liberada no CSP) |
| API homologacao | `https://hemodinks-api-1-90nb.onrender.com` |
| API local | `http://localhost:5000` |
| Swagger local | `http://localhost:5000/swagger` |
| Scalar local | `http://localhost:5000/scalar` |
| OpenAPI local | `http://localhost:5000/openapi/v1.json` |

Em ambiente publicado, Swagger/Scalar/OpenAPI dependem de `ApiDocumentation__Enabled=true` na API.

## Arquivos de ambiente

Ambiente local:

```powershell
Copy-Item .env.example .env.local
```

Ambiente confirmation local:

```powershell
Copy-Item .env.confirmation.example .env.local
```

## Variaveis

Minimo para qualquer build publicado:

```text
VITE_API_URL=https://<api-publica>
VITE_APP_ENV=production
VITE_APP_VERSION=<versao-ou-sha>
```

Observabilidade opcional no browser:

```text
VITE_NEW_RELIC_ACCOUNT_ID=<opcional>
VITE_NEW_RELIC_AGENT_ID=<opcional>
VITE_NEW_RELIC_APPLICATION_ID=<opcional>
VITE_NEW_RELIC_BEACON=<opcional>
VITE_NEW_RELIC_ERROR_BEACON=<opcional>
VITE_NEW_RELIC_LICENSE_KEY=<opcional>
VITE_NEW_RELIC_TRUST_KEY=<opcional>
```

Notas:

- `VITE_NEW_RELIC_BEACON` e `VITE_NEW_RELIC_ERROR_BEACON` sao avancadas e podem ficar vazias.

## Validacao antes de deploy

Em maquina nova:

```powershell
npm ci
npx playwright install chromium
```

Checklist local recomendado:

```powershell
npm run verify
npm run budget
npm run test:e2e
npm run test:e2e:responsive
npm run audit:a11y
npm run analyze
npm run audit:lighthouse
```

Artefatos uteis:

```text
dist/
dist/bundle-stats.html
reports/lighthouse/
```

GitHub Actions externas ficam pinadas por SHA completo com a versao em comentario
(`uses: owner/action@<sha> # vX.Y.Z`); `npm run test:release-gate` bloqueia tag, branch ou SHA curto. O Dependabot
(`.github/dependabot.yml`) abre um PR semanal agrupado para `developer` atualizando SHA e comentario (#222 da API).

Dependencias npm (#261): Dependabot alerts e security updates ficam habilitados no repositorio
(Settings > Code security). O ecossistema `npm` do `dependabot.yml` tem `open-pull-requests-limit: 0`,
entao so abre PRs de correcao de CVE (o GitHub os abre contra a branch padrao, `main`). No CI, o job
`Dependency audit` roda `npm audit --omit=dev --audit-level=high` em todo run, sem reuso de escopo, e
`Test and build` exige sucesso dele: CVE alta ou critica em dependencia de producao bloqueia merge e deploy.
Desde dezembro/2026 o mesmo job tambem roda `npm audit --audit-level=critical` (todas as dependencias):
CVE critica em devDependency bloqueia, porque build e testes rodam na maquina de quem desenvolve
(ex.: cross-spawn, injecao de comando no Windows). Alta ou moderada so de devDependencies aparece nos alertas, mas nao bloqueia.

## Alvos de hospedagem e headers de seguranca (#266)

| Alvo | Arquivo de headers | Uso | Publicacao |
| --- | --- | --- | --- |
| Azure Static Web Apps | `public/staticwebapp.config.json` | producao | CI, push na `main` |
| Vercel `hemodinks-front-confirmation` | `vercel.json` | homologacao | integracao Git da Vercel, push na `developer` |
| Imagem Docker (nginx) | `nginx.conf` | execucao local/self-hosted (`docker-compose.yml`) | nenhuma automatica |
| Imagem Docker com proxy `/api` | `nginx.proxy.conf.template` | idem, quando `API_UPSTREAM` esta definido (`docker/15-api-proxy.sh`) | nenhuma automatica |

O `src/vercel.json` so mantem desabilitado o projeto Vercel legado de producao; nao tem headers.

A CSP e os headers de seguranca globais desses quatro arquivos vem de `security-headers.json`, a fonte unica:

- Para liberar um dominio novo (API, New Relic etc.), edite `contentSecurityPolicy` em `security-headers.json`,
  rode `npm run security-headers:write` e revise o diff dos quatro destinos.
- Diferencas por ambiente ficam declaradas em `targets`: so a homologacao acrescenta a API do Render ao `connect-src`
  e ao `img-src` (`cspAppend`) e o `X-Robots-Tag`; o HSTS vai para Azure e Vercel; o nginx nao envia HSTS (TLS fica fora dele).
- #310: `style-src 'self'` (sem `'unsafe-inline'`: nenhum `<style>` e injetado em tempo de execucao; estilos via
  props do React usam CSSOM e nao sao afetados) e `img-src 'self' data: blob:` + host da API (fotos sao servidas
  pela API; sem curinga `https:`). Imagem de outro dominio exige liberar o host aqui.
- Os 3 shards de E2E do CI rodam contra o build de producao (`vite preview`) com essa CSP
  (`npm run test:e2e:csp`, `playwright.csp.config.ts`, `e2e/csp-guard.ts`): qualquer `securitypolicyviolation`
  reprova o teste. O dev server do Vite injeta `<style>` e nao serve para validar CSP.
- `npm run test:security-headers` (`node --test`, passo "Check security headers drift" do CI) falha se algum destino
  divergir do canonico; `npm run verify` roda a mesma conferencia (`npm run security-headers`).
- Headers de cache, `X-Robots-Tag` por rota e demais regras continuam editados direto em cada arquivo.

## Azure Static Web Apps: producao

`public/staticwebapp.config.json` define o fallback SPA, os headers de seguranca e as regras de cache. O arquivo e copiado para a raiz de `dist` pelo build do Vite.

O CI chama `.github/workflows/azure-static-web-apps-production.yml` somente depois de
`Test and build` terminar com sucesso no mesmo run. `Test and build` e o portao que
agrega `Dependency audit` e tres jobs paralelos de teste: `Unit tests and build` (testes do gate, auditoria de
arquitetura, Vitest, performance, build e budget), `E2E (n/3)` (Playwright em 3 shards)
e `Responsive smoke matrix` (matriz responsiva/tenant). A decisao fica em
`scripts/ci-gate.mjs`: falha, cancelamento, job ignorado sem prova ou saida inesperada
do escopo bloqueiam a publicacao.

- Producao aceita apenas `push` para `main` ou **Run workflow no CI**, selecionando
  `main`. PRs e outras branches nao publicam. O Azure reusable nao tem trigger direto.
- Reuso do PR (`scripts/ci_scope.py`): no push da `main`, os jobs de teste sao pulados
  somente se o commit for o merge de um PR cuja base e o `before` do push, a base e
  ancestral do head do PR, a arvore do merge e identica a do head e, num run
  `pull_request` do CI para esse head, os jobs de teste reais (`Unit tests and build`,
  todos os `E2E (n/3)` e `Responsive smoke matrix`) terminaram com `success`. Run que so
  passou por ter pulado testes nao vale como prova. Qualquer duvida ou erro roda tudo.
  Mudanca so de documentacao na `main` roda tudo; **Run workflow** na `main` roda tudo.
- Os dois checkouts e `VITE_APP_VERSION` usam o mesmo `github.sha`; nao ha download de
  artefatos de outro run. O build de producao e sempre refeito no proprio deploy.
- O deploy preserva build de producao, budget, `dist`, fallback SPA e a acao Azure
  existentes. Os testes unitarios nao sao repetidos no deploy: ja fazem parte do
  portao `Test and build`. O build CI usa ambiente CI, sem credenciais de producao.
- Permissao do token GitHub: apenas `contents: read`. O token Azure e passado
  explicitamente ao reusable e fica restrito a validacao de inputs/upload.
- Runs da main nao se cancelam automaticamente; o upload tem concorrencia global
  `azure-static-web-apps-production`, sem cancelamento. O GitHub pode substituir
  execucoes pendentes; nao ha garantia de ordem FIFO nem de publicar todo push.
- Imediatamente antes do upload, a API GitHub deve confirmar que o SHA ainda e o
  HEAD da main. SHA antigo, resposta vazia ou erro bloqueiam, inclusive em reruns.
  Consulta e upload nao sao atomicos: main pode avancar durante o upload; a
  serializacao impede que um upload antigo sobreponha outro upload novo concluido.
- Rerun do job de deploy pode repetir a mesma revisao se ela ainda for a main;
  reutiliza o sucesso do CI daquele run/SHA. Nao ha promessa de upload exactly-once.
- Previews e homologacao Vercel continuam separados, sem novo trigger de producao.
- Depois do upload, `scripts/newrelic-change-tracking.mjs` registra o deploy no card
  **Deployments** do app Browser do New Relic (versao = SHA curto, commit e link do run).
  Precisa do secret `NEW_RELIC_API_KEY` (User key `NRAK-...`, a mesma da API) no environment
  `azure-production`, alem de `VITE_NEW_RELIC_ACCOUNT_ID`/`VITE_NEW_RELIC_APPLICATION_ID`.
  Sem ele, ou se a NerdGraph falhar, o passo so avisa: nunca bloqueia nem desfaz o deploy.

### Protecao e transicao (#181)

Auditoria em 23/10/2026: main tinha `enforce_admins: true`, sem required checks;
nenhum ruleset. Foi configurado e relido via API o check **Test and build**,
vinculado ao GitHub Actions (`app_id: 15368`), com `strict: true`, preservando as
demais protecoes. Esse check agrega E2E e matriz responsiva. Conferir em
Settings > Branches > main > Require status checks > Test and build, com branch
atualizada obrigatoria. Nao exigir o check de deploy em PR: ele e intencionalmente
ignorado fora da main.

#309 (24/11/2026): `main` exige `Test and build`, `CodeQL`, `Analyze (javascript-typescript)` e
`Analyze (actions)` (strict); `developer` exige `Test and build`, com `enforce_admins`, sem force push nem
exclusao. Os jobs de E2E nao sao exigidos um a um: `Test and build` ja falha se E2E desktop ou responsivo
falharem, e quando a reutilizacao comprovada pula a matriz o check aparece como `E2E (${{ matrix.shard }}/3)`,
o que travaria o PR. O `sync-developer` passou a rodar ao fim do CI da `main` (`workflow_run`), porque o push
na `developer` so e aceito com `Test and build` aprovado no commit (vale apos a proxima promocao para a `main`).

O workflow legado `azure-static-web-apps-white-grass-0d59a4410.yml` (ID `310093793`)
foi desativado via API e relido como `disabled_manually`: reruns historicos usam
definicoes antigas e poderiam contornar o gate. Seu caminho foi substituido pelo
novo reusable. **Nao reabilitar o workflow legado**. A publicacao automatica fica
suspensa ate integrar esta mudanca; nao houve deploy, commit ou merge nesta tarefa.
Verificacao read-only:

```powershell
gh api repos/Hemodinks/hemodinks-front/branches/main/protection/required_status_checks
gh api repos/Hemodinks/hemodinks-front/rulesets
gh api repos/Hemodinks/hemodinks-front/actions/workflows/310093793 --jq '.state'
npm run test:release-gate
```

Plano de implantacao: revisar o diff e testes, integrar primeiro em developer por
processo autorizado, validar CI remoto sem producao, promover a main somente com
autorizacao. O reusable local e carregado do mesmo commit do caller. Nao executar
Run workflow em main apenas para testar: isso publica apos CI aprovado.

Rollback: reverter o conteudo da SPA em um novo commit da main, preservando os
workflows do gate, e executar CI completo antes de publicar. Nao reexecutar run
antigo, remover `needs`, restaurar o workflow legado ou desativar required checks.
Front #162 e API #171 seguem abertas na auditoria; testes tenant do frontend usam
API simulada e nao substituem a validacao integrada com a API.

Validacao local em 23/10/2026: 25 testes do gate aprovados; actionlint 1.7.12,
auditoria de arquitetura, build e budget aprovados. A consulta real read-only ao
GitHub aceitou HEAD atual e rejeitou SHA divergente. Vitest completo com dois
workers: 757 aprovados e 4 timeouts em `src/App.test.tsx` (111 arquivos aprovados,
1 falhou). Reexecucao apenas dos quatro cenarios: 2 aprovados e 2 timeouts
reproduzidos (`lista e cadastra pacientes` e `libera cadastro, edicao, arquivos e
foto para medico mesmo sem feature de gerenciamento`). A tentativa inicial sem
limite de workers foi interrompida apos timeout em ReportsChecklist; os 4 testes
desse arquivo passaram isoladamente. Nenhum timeout/assertion foi alterado.
Essa execucao local nao pode ser declarada verde; falhas devem bloquear o release.
Playwright completo: 197 aprovados, 1 falhou (evidencias visuais desktop/mobile),
1 flaky (refresh/exclusao de usuarios em 390px) e 27 ignorados, em 29,6 minutos.
Matriz responsiva/tenant: 54 aprovados, sem falhas ou flaky, em 7,0 minutos
(18 desktop, 18 tablet, 18 smartphone). Fixtures de API simulada, sem credenciais
de producao. Esses resultados locais nao comprovavam CI integral aprovado.
Validacao local executada em Windows/Node 24.14.0; o CI usa Ubuntu/Node 22.

Atualizacao da integracao (#181), 23/10/2026: o
[CI 40032049065](https://github.com/Hemodinks/hemodinks-front/actions/runs/40032049065)
concluiu `Test and build` com sucesso na `developer`, commit `2391307`. O job de
deploy foi ignorado, como esperado fora da `main`. Essa evidencia remota nao
altera os resultados locais historicos acima nem comprova API real em producao.

A branch `integration/issue-181-ci-e2e-main` combina esse commit com a `main`
`1a2a9bf`, sem conflitos. Os 39 commits exclusivos da `main` eram historico de
merges, sem diferenca funcional adicional nas arvores da aplicacao. A PR deve
validar novamente `Test and build` sobre a combinacao com a base atualizada,
conforme protecao `strict`; a execucao antiga da `developer` nao substitui esse
check. O merge na `main` dispara CI e, somente apos sucesso, o deploy. O workflow
legado permanece desativado. Nenhum deploy faz parte da preparacao desta PR.

Segredos necessarios:

```text
AZURE_STATIC_WEB_APPS_API_TOKEN_WHITE_GRASS_0D59A4410
VITE_API_URL
```

O workflow de CI (`.github/workflows/ci.yml`) continua sendo o gate dos PRs e pushes. Lighthouse fica separado em `.github/workflows/lighthouse.yml` e deve ser iniciado manualmente quando necessario.

O arquivo `src/vercel.json` mantém desabilitado o projeto Vercel legado de produção. O `vercel.json` da raiz pertence à homologação e habilita deploy automático somente para a branch `developer`.

### Sincronização da developer após release

O reuso do CI do PR no push da `main` exige que o commit de merge do release anterior esteja na `developer`.
`.github/workflows/sync-developer.yml` faz isso sozinho: a cada push na `main`, avança a `developer` até o SHA do
release **somente por fast-forward** (`git push` sem `--force`; permissão `contents: write` só nesse job). Se a
`developer` tiver commits que a `main` não tem, ou mudar durante a sincronização, nada é enviado: o job emite um aviso
e o release seguinte apenas roda a suíte completa. Push feito com `GITHUB_TOKEN` não dispara outros workflows
(a Vercel ainda republica a homologação com o mesmo conteúdo).

### PWA (#206)

- `/sw.js` vai sempre sem cache HTTP (`no-cache, no-store, must-revalidate`) e com `Service-Worker-Allowed: /`, no
  Azure (`staticwebapp.config.json`) e na Vercel (`vercel.json`), para uma nova versão do worker chegar.
- `/manifest.webmanifest` com `Cache-Control: no-cache`, MIME `application/manifest+json` e fora do fallback SPA.
- Smoke após deploy: DevTools > Application > Manifest sem erros; Service Workers ativo em `/`; Cache Storage só com
  `hemodinks-static-*` contendo só `/assets/*`.

## Vercel: homologacao

`vercel.json` define o projeto `hemodinks-front-confirmation`:

- framework `vite`
- install `npm ci`
- build `npm run build && npm run budget`
- output `dist`
- deploy Git habilitado somente para `developer`
- proxy de `/api/:path*` para `https://hemodinks-api-1-90nb.onrender.com/api/:path*` (mesmo site do front, evitando bloqueio de cookie entre sites)
- rewrite SPA de `/(.*)` para `/index.html`
- headers de segurança e cache dos assets

Variaveis principais:

```text
VITE_API_URL=<origem do proprio front, para usar o proxy /api, ou https://hemodinks-api-1-90nb.onrender.com>
VITE_APP_ENV=confirmation
VITE_APP_VERSION=<versao-ou-sha>
```

A API de homologacao atual e o servico Render `hemodinks-api-1`; so ele e liberado no CSP do `vercel.json`. A CSP de
producao (`staticwebapp.config.json`, `nginx*.conf`) nao libera nenhuma API do Render (issue #220). As duas saem de
`security-headers.json` (ver "Alvos de hospedagem e headers de seguranca").
`.env.confirmation.example` reproduz esse build localmente.

A homologacao do front e publicada pela integracao Git da Vercel a cada push na `developer`; nenhum workflow deste
repositorio publica a homologacao.

New Relic na homologacao: app Browser **Hemodinks Front HOMOL** (`applicationID` 601695837), separado do de producao.
As variaveis `VITE_NEW_RELIC_*` desse app ficam no ambiente Production do projeto `hemodinks-front-confirmation` na
Vercel (o agente so liga se elas existirem e apos o consentimento de analise). A cada deploy concluido da `developer`,
o workflow `newrelic-homologation-deploy-marker.yml` (evento `deployment_status` da Vercel, so `Production` e
`vercel[bot]`, commit confirmado na `developer`) registra o marcador no card **Deployments** desse app. Ele usa o
secret de repositorio `NEW_RELIC_API_KEY` (User key `NRAK-...`); sem ele so avisa, e nunca afeta o deploy. A API correspondente e publicada pelo workflow `Publish Homologation` do
`hemodinks-api` (ver `hemodinks-api/docs/homologation-migrations.md`).

Não use **Redeploy** em um deployment antigo que ainda contenha redirects ou rewrites inválidos. Crie um deployment a partir da versão mais recente da branch `developer`; a Vercel aplicará o `vercel.json` correspondente ao novo commit.

## SEO e indexacao

- Indexaveis somente `/` (login), `/termos-de-uso` e `/politica-de-privacidade`
  (`src/app/pageMetadata.ts`). O componente `PageMetadata` (`src/App.tsx`) atualiza
  titulo, descricao, canonical e `meta robots` a cada rota; telas internas recebem
  `noindex, nofollow` e nao expoem canonical.
- Producao (Azure): `public/staticwebapp.config.json` envia `X-Robots-Tag: noindex, nofollow`
  nas rotas de `VIEW_PATHS` e em `/configuracoes`, junto com o mesmo `Cache-Control` sem cache
  de `/index.html` (rota com regra propria nao herda o header do fallback). Rota interna nova
  precisa entrar nessa lista; `src/deploymentConfig.test.ts` falha se faltar.
- Homologacao (Vercel): `vercel.json` envia `X-Robots-Tag: noindex, nofollow` em tudo,
  para nao competir com producao nos buscadores.
- `public/robots.txt` libera o rastreamento (o `noindex` precisa ser lido pelo buscador)
  e aponta `public/sitemap.xml`, que lista somente as tres paginas publicas.
- `index.html` traz Open Graph, Twitter Card (`public/og-image.png`, 1200x630), dados
  estruturados `SoftwareApplication` e a verificacao do Google Search Console. O JSON-LD
  e bloco de dados, nao script executavel: nao exige mudanca na CSP.

## CORS esperado na API

A API precisa permitir a origem do front publicado.

Producao:

```text
Cors__AllowedOrigins__0=https://hemodinks.gestao-saude.tec.br
```

Homologacao Vercel:

```text
Cors__AllowedOrigins__0=https://hemodinks-homologacao.gestao-saude.tec.br
```

## Smoke test apos deploy

Validar no navegador:

- login
- reset de senha por token
- selecao de clinica e identificacao de equipe
- dashboard carregando resumo
- notificacoes abrindo, marcando como lidas e atualizando contadores
- usuarios e meu cadastro
- listagem, filtros (tipo e status da cirurgia) e formulario de pacientes
- observacoes de pacientes
- faturamento medico, historico e relatorios
- grupos medicos
- agenda e notificacoes
- clinicas, opcoes (tema e troca de senha) e monitoramento
- exportacao XLSX e PDF
- layout sem scroll horizontal em `390px`, `820px` e `1440px`
- tutoriais interativos
- fallback do Error Boundary
- eventos do New Relic Browser quando configurado

## Troubleshooting

Se a tela ficar em branco em rota direta, confirme a rewrite SPA para `/index.html`.

Se login ou consultas falharem, revise `VITE_API_URL` e as origens CORS da API publicada.

Se o E2E falhar em maquina nova:

```powershell
npx playwright install chromium
```

Se o bundle crescer ou o build ficar lento:

```powershell
npm run analyze
```

Abra `dist/bundle-stats.html` e confira se `jspdf` e outros pacotes pesados continuam em chunks separados.

