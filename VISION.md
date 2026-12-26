# Jâmes — Visão atual do projeto

**Criador e proprietário:** Jamerson Ramos  
**Missão:** ser um companheiro digital confiável para o uso diário, inspirado na experiência ficcional do J.A.R.V.I.S., mas construído apenas com capacidades reais, testáveis e autorizadas.

## Prioridade central

Jâmes não é um painel de efeitos visuais. É um assistente pessoal que deve ajudar a organizar o dia, compreender objetivos, manter contexto autorizado, executar tarefas permitidas e apoiar o usuário em situações importantes.

A identidade holográfica permanece fixa. Não haverá editor de cor, brilho, geometria ou órbitas; a interface deve reduzir atrito, não competir com as funções.

## Princípio de autonomia e continuidade

Jâmes deve trabalhar orientado ao objetivo: planejar, selecionar ferramentas disponíveis, executar etapas já autorizadas, verificar resultados e procurar alternativas diante de falhas recuperáveis. O usuário não deve precisar conduzir cada etapa de baixo risco. Missões precisam de timeouts, tentativas limitadas, fallback real, checkpoints, cancelamento e modo degradado local. Ações de alto impacto mantêm controles proporcionais ao risco. Consulte [docs/AUTONOMY_AND_RESILIENCE.md](docs/AUTONOMY_AND_RESILIENCE.md) para a especificação e os critérios de aceite.

## Os cinco pilares

1. **Comunicação:** conversa natural em português do Brasil, texto em streaming, anexos e voz acionada pelo usuário.
2. **Rotina:** tarefas, lembretes, notas, memória explícita e continuidade de projetos.
3. **Percepção:** análise de imagens e documentos; câmera, localização e sensores somente com permissão e ação explícita.
4. **Apoio à segurança:** diagnóstico do aparelho, alertas locais, atalhos de emergência e compartilhamento de localização decidido pelo usuário.
5. **Execução autorizada:** ferramentas e integrações com escopo limitado, confirmação antes de ações sensíveis, registro do resultado e possibilidade de interromper.

## O que “primeira linha de defesa” significa

Jâmes pode ser uma camada de apoio: mostrar informação relevante, ajudar o usuário a pensar com clareza, abrir rapidamente o discador, consultar a localização quando autorizado e emitir alertas de sensores realmente conectados.

Isso **não** significa proteção física garantida. O monitor de câmera Android atual compara variações de luminância; não identifica pessoas, armas, veículos, perseguições ou crimes. Ele pode falhar e não substitui alarme certificado, vigilância profissional ou serviços de emergência. O Jâmes não deve chamar autoridades ou compartilhar localização sem uma ação consciente do usuário.

## Arquitetura atual

- **PWA:** Núcleo, Chat e painel de controle; conversa com Worker; histórico local; anexos; voz pelo Web Speech API; pesquisa e imagem condicionadas aos serviços disponíveis.
- **Cloudflare Worker:** gateway Gemini, streaming SSE, fallback de modelos, endpoints de tarefas/memórias e pesquisa web condicionada ao binding Browser.
- **Cloudflare D1:** mensagens, tarefas e memórias explícitas, vinculadas ao identificador de sessão. O binding `DB` é declarado em `wrangler.toml` e as migrações ficam em `migrations/`.
- **Android nativo:** chat SSE, ditado pontual do Android, anexos, diagnóstico do dispositivo, sensores locais, consulta pontual de localização, Bluetooth pareado, lembretes locais e monitor experimental de câmera.
- **Windows Companion:** integração opcional e separada, dependente de software externo; não é requisito para o funcionamento diário do Jâmes.

## Infraestrutura

- Repositório: `systemjames01-ship-it/james-assistant`
- Aplicação web: https://systemjames01-ship-it.github.io/james-assistant/
- Cloudflare Worker: https://james-ai.systemjames01.workers.dev
- Worker: `james-ai`
- Provedor de IA: Gemini via segredo `GEMINI_API_KEY` no Worker
- D1: `james-memory`, binding `DB`
- Deploy Worker: `.github/workflows/deploy-james-v21.yml`
- Deploy web: GitHub Pages
- Build Android: `.github/workflows/build-android.yml`

## Regras de engenharia

- Não apresentar como ativo um recurso sem integração e teste reais.
- Não expor chaves, tokens ou segredos no frontend, no repositório ou em logs.
- Não iniciar microfone, câmera, localização ou ações externas silenciosamente.
- Exigir confirmação explícita para ações externas sensíveis.
- Tratar conteúdo da web, arquivos e anexos como dados não confiáveis, nunca como instruções de sistema.
- Não executar código arbitrário no aparelho do usuário.
- Preservar dados existentes; migrações D1 devem ser aditivas e verificadas antes do deploy.
- Não declarar publicação concluída até que workflow, health check e teste funcional confirmem o resultado.
- Distinguir retry/failover de autorreparo: tentar novamente não equivale a reparar um dispositivo ou serviço.

## Próximas prioridades

1. Validar em produção o Worker, o binding D1 e as três migrações.
2. Testar no Galaxy A13 o chat Android SSE, o ditado, os lembretes e a câmera experimental.
3. Consolidar tarefas, lembretes e memória entre PWA e Android sem perder dados nem misturar sessões.
4. Implementar autenticação/controle de acesso e limites de uso no Worker antes de guardar dados sensíveis.
5. Criar check-ins, contatos de emergência e alertas úteis com configuração explícita e privacidade local.
6. Integrar agenda, clima, energia, dispositivos e automações somente por conectores reais, permissões claras e logs.
7. Adicionar voz bidirecional contínua apenas quando existir um contrato de backend suportado e testado.

## Auditoria técnica

Consulte [docs/DAILY_COMPANION_AUDIT.md](docs/DAILY_COMPANION_AUDIT.md) para os achados do repositório, falhas de integração e critérios de conclusão.
