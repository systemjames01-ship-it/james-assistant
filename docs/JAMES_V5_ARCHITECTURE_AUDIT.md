# Jâmes — Auditoria técnica e arquitetura-alvo v5

Data da auditoria: 2026-12-02  
Base examinada: branch `main` do repositório `systemjames01-ship-it/james-assistant`.  
Escopo: inspeção estática dos arquivos versionados. Nenhum deploy, segredo, dado D1 ou recurso de produção foi alterado.

## 1. Diagnóstico confirmado

### Worker e comunicação
- `worker.js` implementa somente POST de conversa textual com `message` e `history`.
- A chamada ao Gemini usa apenas `gemini-3.8-flash`; não há fallback real nesse arquivo.
- O Worker transmite a resposta SSE diretamente. O frontend atual também consome SSE, portanto esse contrato básico está alinhado.
- `sessionId` e `mode` enviados pelo frontend são ignorados pelo Worker.
- O endpoint GET informa `aiConfigured`, mas não consulta D1 nem informa `databaseConfigured`.
- A lista de capacidades anunciada pelo GET inclui `vision_bridge` e `voice_bridge`, mas o Worker não implementa recebimento de anexos, visão ou uma ponte de voz nesse arquivo. A UI não deve apresentar essas capacidades como operacionais.

### Memória e persistência
- `wrangler.toml` não declara binding D1.
- `worker.js` não acessa `env.DB`.
- O histórico usado pela conversa é enviado pelo navegador; não há leitura ou gravação persistente no D1 pelo Worker atual.
- As migrações 0001, 0002 e 0003 existem para mensagens, tarefas e memórias, mas a existência dos SQLs não prova que tenham sido aplicadas no banco remoto.

### Testes e automação
- `tests/worker.test.mjs` espera fallback, JSON de resposta, anexos, ferramentas, tarefas e D1 que não existem no Worker atual. Portanto a suíte descreve outro contrato/implementação.
- `scripts/check-frontend.mjs` procura IDs, arquivos e integrações de versões anteriores/alternativas que não correspondem ao `index.html` e `james.js` atuais. O script de verificação não deve ser considerado válido sem reconciliação.
- `npm test` atualmente executa apenas verificações sintáticas de `worker.js` e `james.js`; não executa `tests/worker.test.mjs`.
- O workflow de deploy executa `npm test`, aplica migrações e depois tenta consultar rotas `action=tasks` e `action=memories`. Essas rotas não existem no Worker atual. O workflow não deve ser tratado como prova de deploy funcional.
- A interface contém ações/indicadores simulados ou locais: por exemplo, a ação “visão” altera a apresentação após um timeout, sem enviar imagem para o modelo; os controles holográficos atualizam rótulos locais.

## 2. Arquitetura-alvo

O Jâmes deve ser um sistema modular, não uma coleção de botões. Os módulos compartilham um contrato versionado e contexto autorizado.

1. **Jâmes Core** — identidade, instruções, planejamento, seleção de ferramentas, gestão de estado e respostas.
2. **Jâmes Memory** — histórico de conversas, memórias explícitas e preferências, tarefas e recuperação contextual no D1; consentimento, exportação e exclusão controlados pelo proprietário.
3. **Jâmes Agent** — ferramentas com esquemas validados, execução em etapas, confirmação para ações externas e registro de auditoria.
4. **Jâmes Perception** — anexos de imagem/documento e, separadamente, áudio; cada modalidade só aparece como ativa quando há caminho real testado.
5. **Jâmes Ecosystem** — conectores Android, navegador, computador, TV e dispositivos locais; cada integração isolada e baseada em permissões.
6. **Control Plane** — ON/OFF, permissões por capacidade, estado real, limites, logs e revogação.

## 3. Sequência de implementação segura

### Fase 0 — Congelar e validar a base
- Manter produção intacta.
- Fazer testes que correspondam ao contrato real do Worker.
- Remover indicadores falsos e separar capacidades implementadas de planejadas.
- Estabelecer health check que informe estado real sem revelar segredos.

### Fase 1 — Contrato central
- Definir um único esquema de pedido/resposta com versão, `sessionId`, modo, histórico e anexos tipados.
- Definir resposta SSE e erros estruturados de forma consistente.
- Validar tamanho, MIME type, limites de contexto e origem CORS.
- Implementar fallback apenas após confirmar modelos e limites disponíveis no provedor.

### Fase 2 — Memória persistente
- Confirmar banco remoto, tabelas e binding antes de qualquer migração.
- Adicionar D1 ao Wrangler usando o ID real obtido da conta, sem inventá-lo.
- Implementar leitura/gravação de mensagens e tarefas com isolamento por sessão/usuário.
- Implementar memórias explícitas e controles de consulta, edição e exclusão.
- Testar migração aditiva e recuperação antes de ativar em produção.

### Fase 3 — Agente e ferramentas
- Registro de ferramentas com allowlist, validação de argumentos e timeout.
- Planejamento multi-etapas com estado persistido.
- Confirmação humana para ações com efeitos externos.
- Nunca alegar que uma tarefa foi executada sem retorno verificável da integração.

### Fase 4 — Percepção multimodal
- Upload real e validação de imagens/documentos.
- Testes de limites, privacidade e erros.
- Voz de entrada/saída desacoplada da conversa textual, com controles do proprietário.

### Fase 5 — Ecossistema e monitoramento
- Começar por integrações locais compatíveis e autorizadas.
- Monitoramento proativo somente com fonte de dados, agendamento, localização autorizada, limites e verificação de entrega.
- Não prometer operação 24/7 enquanto não houver infraestrutura e testes que sustentem isso.

## 4. Critérios de aceite

- Nenhuma capacidade é anunciada como ativa sem implementação e teste.
- Testes unitários cobrem sucesso, falha do provedor, timeout, CORS, sessão, D1 e ferramentas.
- Teste de integração verifica conversa real e persistência real em ambiente de teste.
- Deploy de produção só ocorre após testes verdes e verificação de saúde; migrações são executadas separadamente e de forma idempotente.
- A interface exibe estados derivados do Worker, não valores fixos.
- Segredos nunca entram no repositório, logs ou mensagens.
- Caminho de execução permanece dentro do orçamento R$ 0,00, respeitando quotas e limites gratuitos verificados.

## 5. Limites desta auditoria

Esta inspeção não confirma a configuração real da conta Cloudflare, a aplicação remota das migrações, a validade atual da chave Gemini, quotas do provedor ou o estado do GitHub Actions. Esses pontos exigem verificações autenticadas e não devem ser inferidos do código-fonte.
