# Registro permanente de publicação do Jâmes

Este arquivo registra identificadores e nomes para futuras publicações. **Não contém o valor do token** e nunca deve conter chaves ou credenciais secretas.

## Infraestrutura fixa

- Repositório: `systemjames01-ship-it/james-assistant`
- Worker: `james-ai`
- URL: `https://james-ai.systemjames01.workers.dev`
- Cloudflare Account ID: `f856fa8ecd90e4f82fb42d0732c7f723`
- D1: `james-memory`
- D1 database ID: `1f218720-63f0-4f8a-b062-86e4eeddcbfb`
- Binding: `DB`
- Configuração: `wrangler.toml`
- Workflow: `.github/workflows/deploy-james-v21.yml`

## Credencial reutilizável do GitHub Actions

- Nome amigável do token no Cloudflare: `Jâmes-GitHub-Deploy`
- Nome exato do segredo no GitHub: `CLOUDFLARE_API_TOKEN`
- Local: repositório → Settings → Secrets and variables → Actions → Repository secrets.
- **Cadastrar uma única vez e reutilizar em todas as publicações. Não criar um token novo a cada deploy.**
- O valor secreto não pode ser recuperado pela API do GitHub e nunca deve ser salvo no repositório, commits, logs, mensagens ou memória.
- Se o token já estiver salvo como `CLOUDFLARE_API_TOKEN`, ele será reutilizado até expirar, ser revogado ou perder permissões.
- Se for necessário rotacioná-lo, atualize o mesmo segredo `CLOUDFLARE_API_TOKEN`; não crie outro nome. Prefira validade sem expiração, se permitido pela política da conta, e permissões mínimas para publicar Workers e aplicar migrações D1 na conta acima.

## Próximas publicações

1. Alterações em `worker.js`, `wrangler.toml` ou `migrations/**` na branch `main` acionam automaticamente o workflow.
2. O workflow executa `npm test`, verifica as credenciais sem exibi-las, aplica as migrações D1, confirma tabelas/índices, publica o Worker e testa saúde/comunicação.
3. Se faltar `CLOUDFLARE_API_TOKEN`, confirmar o segredo existente nas configurações do repositório. Não criar token novo antes de verificar o cadastro.

## Estado verificado em 24/12/2026

- Testes de validação passaram no commit `b9c200026ca7faafd2db20aebbdc00b935c81d92`.
- Deploy run `51504728166` falhou na etapa **Conferir credenciais sem exibi-las**.
- Migrações D1 e publicação foram puladas; esse run não publicou o Worker nem aplicou migrações.
- O log indica que `CLOUDFLARE_API_TOKEN` não estava disponível para o workflow. Isso não prova que o token Cloudflare deixou de existir: o segredo do GitHub não foi entregue à execução.
- Para retomar: confirmar/cadastrar o token existente no segredo de repositório `CLOUDFLARE_API_TOKEN` e reexecutar o workflow. Se o segredo já estiver correto, não é necessário criar outro token.
