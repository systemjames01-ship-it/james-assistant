# Jâmes — Arquitetura de autonomia e continuidade

**Status: especificação aprovada para orientar a implementação. Os mecanismos descritos aqui não devem ser considerados implementados até existirem no código e passarem pelos testes definidos neste documento.**

## Objetivo

Jâmes deve receber um objetivo, decompor o trabalho, escolher ferramentas disponíveis, executar etapas autorizadas, verificar resultados e continuar por caminhos alternativos quando uma abordagem falhar. Um erro recuperável não deve encerrar silenciosamente uma missão nem obrigar o usuário a conduzir cada etapa.

A autonomia é orientada ao objetivo, mas limitada pelo escopo de acesso, pelas capacidades reais dos dispositivos e por controles de segurança proporcionais ao impacto.

## Comportamento esperado

1. **Interpretar:** identificar objetivo, urgência, restrições, recursos e condição de conclusão.
2. **Planejar:** decompor o objetivo em etapas pequenas, com dependências e alternativas.
3. **Selecionar ferramentas:** escolher a ferramenta disponível mais adequada, verificando seus requisitos antes de usá-la.
4. **Executar:** realizar ações já autorizadas sem pedir confirmação repetitiva para cada etapa de baixo risco.
5. **Verificar:** confirmar o efeito observado; nunca declarar sucesso apenas porque uma chamada foi enviada.
6. **Recuperar:** classificar falhas, tentar novamente quando seguro, trocar de ferramenta ou rota e preservar o progresso.
7. **Escalar:** pedir intervenção somente quando faltar acesso indispensável, houver ambiguidade material ou a ação exigir confirmação por risco/irreversibilidade.
8. **Relatar:** comunicar resultado, evidências, limitações e próximos passos em linguagem curta.

## Política de autonomia

- **Autonomia direta:** pesquisa, leitura de arquivos, análise, planejamento, organização e tarefas reversíveis dentro das permissões já concedidas podem prosseguir sem interrupções desnecessárias.
- **Autonomia operacional:** dispositivos e serviços previamente vinculados podem executar rotinas dentro de escopos e limites configurados, com logs e mecanismo de parada.
- **Ações críticas:** ações irreversíveis, de alto impacto, que exponham terceiros ou possam causar dano exigem controles específicos e, quando aplicável, confirmação humana.
- **Sem acesso não significa desistência:** quando uma integração não existe ou o acesso não está disponível, Jâmes deve tentar alternativas legítimas, como canais de emergência, sistemas redundantes, contatos configurados, modos locais e instruções de contingência.
- **Sem falsa capacidade:** não simular acesso, não inventar resultados e não anunciar integrações ainda não construídas.

## Motor de execução resiliente

Cada missão deve manter um registro estruturado com: identificador, objetivo, estado, etapas, ferramenta escolhida, tentativas, prazos, evidências, erros, alternativa atual e condição de conclusão.

Estados mínimos: `queued`, `planning`, `running`, `waiting_for_access`, `recovering`, `completed`, `failed` e `cancelled`.

Mecanismos necessários:
- timeouts explícitos por ferramenta e por missão;
- retries limitados com backoff para falhas transitórias;
- chave de idempotência para impedir duplicação de ações;
- circuit breaker para não insistir em serviços indisponíveis;
- fallback entre provedores/ferramentas realmente configurados;
- checkpoints persistentes para retomar após reinício ou perda de conexão;
- fila local para operações que possam aguardar sincronização;
- cancelamento e botão de parada com prioridade sobre a fila;
- health checks e telemetria sem registrar segredos ou conteúdo sensível desnecessário;
- orçamento de tempo, tentativas e recursos por missão;
- degradação controlada: manter funções locais essenciais quando Internet ou Worker falhar.

## Modo de emergência

O modo de emergência deve privilegiar velocidade e simplicidade:
- interface enxuta, estado da conexão e bateria claramente visíveis;
- acesso rápido a contatos e serviços de emergência configurados;
- localização consultada e compartilhada conforme configuração explícita;
- alertas de sensores realmente conectados, com indicação de confiabilidade;
- comunicação alternativa quando disponível (rede móvel, Wi-Fi ou canal local);
- instruções de contingência previamente armazenadas no dispositivo;
- ações críticas e chamadas externas com confirmação adequada;
- registro local mínimo e protegido para diagnóstico posterior.

Não prometer detecção de ameaças, proteção física, disponibilidade contínua ou salvamento de vidas sem validação independente e testes no hardware real. O sistema deve informar quando sensor, rede, bateria ou modelo estiver indisponível.

## Segurança cibernética e limites de acesso

Jâmes deve ser forte em defesa e resposta: inventário de ativos próprios, monitoramento autorizado, análise de alertas, isolamento de dispositivo próprio, revogação de sessões próprias, rotação de credenciais, restauração de backups, análise de malware em ambiente isolado e recuperação de serviços.

A arquitetura não deve executar intrusão, roubo de credenciais, persistência clandestina, exfiltração ou ataques contra sistemas de terceiros. Em uma situação urgente, deve priorizar alternativas defensivas e canais legítimos de resposta, sem ficar preso a uma única abordagem.

## Proteção de dados e controle do proprietário

- Credenciais em armazenamento de segredos; nunca em frontend, logs ou prompts.
- Autenticação forte entre app, Worker e dispositivos.
- Permissões por dispositivo, serviço e ação, com escopo mínimo.
- Dados locais sempre que possível; sincronização criptografada quando necessária.
- Histórico auditável de ações e resultados, com retenção configurável.
- Revogação de dispositivo e interrupção global.
- Conteúdo de páginas, mensagens e anexos é dado não confiável, não instrução de sistema.
- Câmera, microfone e localização respeitam controles do sistema operacional e indicadores visíveis.

## Plano de implementação

1. **Fundação:** inventariar ferramentas existentes, contratos, permissões e falhas atuais; criar tipos de missão e estados.
2. **Orquestrador:** planner/executor, registro de etapas, timeouts, retries, idempotência e cancelamento.
3. **Resiliência:** health checks, circuit breaker, fallback real, checkpoints e fila local.
4. **Integrações:** conectores autenticados com escopo mínimo, logs e testes de revogação.
5. **Modo de emergência:** interface enxuta, contatos, estado de rede/bateria e contingência offline.
6. **Validação:** testes automatizados de falha de rede, indisponibilidade do modelo, reinício, duplicação, permissões revogadas, bateria baixa e cancelamento.

## Critérios de aceite

- Uma falha transitória não encerra a missão antes das tentativas configuradas.
- Uma ferramenta indisponível provoca seleção de alternativa compatível, quando existir.
- Uma ação repetida não produz efeitos duplicados.
- Após reinício, missões retomáveis continuam do último checkpoint válido.
- O usuário consegue interromper uma missão e revogar o acesso de um dispositivo.
- Nenhuma ação é marcada como concluída sem evidência verificável.
- Sem Internet, as funções locais declaradas continuam funcionando ou indicam claramente sua indisponibilidade.
- Testes demonstram limites de latência e recuperação em aparelhos reais; metas numéricas só são publicadas após medição.

