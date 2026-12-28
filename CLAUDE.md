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
