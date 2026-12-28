# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Claude Code

- Para revisar diff que toca login, sessão, troca de clínica ou permissões, use o subagente `security-reviewer`.
- Mudança que cruza front e API: adicione o outro repositório com `/add-dir` em vez de abrir outra sessão.

## Imagens Docker locais

Ao gerar a imagem local do HemoDinks, use sempre as mesmas tags (`hemodinks-api:local`, `hemodinks-workers:local` e
`hemodinks-front:local`), sem criar tags novas. Recrie os containers da aplicação com os mesmos nomes, removendo os
antigos, e mantenha as mesmas configurações, redes e volumes. Não recrie nem remova `hemodinks-sqlserver-dev` e
`hemodinks-azurite`. Depois de confirmar que os containers subiram, rode `docker image prune -f`. Nunca use
`docker system prune`, `docker volume prune` nem `docker compose down -v`.

Rotina semanal de limpeza: toda segunda-feira às 9h, a tarefa "HemoDinks - Limpeza Docker" do Agendador de Tarefas do
Windows roda `C:\Users\George Marcone\scripts\hemodinks-limpeza-docker.ps1`, que executa
`docker builder prune -a -f --filter "until=168h"` (cache de build com mais de 7 dias) e
remove as imagens sem container com mais de 5 dias, exceto as imagens base dos Dockerfiles do HemoDinks
(`mcr.microsoft.com/dotnet/sdk`, `dotnet/aspnet`, `azure-functions/dotnet-isolated`, `mssql/server`, `node` e `nginx`),
com `docker rmi` sem `-f`, e no fim `docker image prune -f`. `-WhatIf` só lista. Se o Docker estiver parado, pula a semana. Log em `C:\Users\George Marcone\scripts\hemodinks-limpeza-docker.log`. Ao mudar a rotina, atualize o
script, a tarefa e este texto juntos.
