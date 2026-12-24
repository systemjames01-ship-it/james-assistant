# Auditoria integral — Jâmes como companheiro diário e camada de apoio à segurança

**Data:** 24/12/2026  
**Base auditada:** branch `main`, árvore Git `d5328b756d71f9e0bec5a51e74a8d3c41065015f`  
**Escopo:** 54 arquivos rastreados, incluindo interface web/PWA, Worker, migrações D1, testes, aplicação Android nativa, workflows e integração Windows.

## Direção aprovada

Jâmes deixa de priorizar personalização estética e passa a priorizar utilidade cotidiana: conversa confiável, tarefas, lembretes, notas, memória autorizada, percepção sob demanda, diagnóstico do aparelho e apoio rápido em situações de risco. O núcleo holográfico permanece como identidade visual fixa, não como objeto de edição.

A expressão “primeira linha de defesa” significa **camada de apoio e alerta**, nunca garantia de proteção física, vigilância certificada ou substituto de serviços de emergência.

## Recursos realmente presentes

- PWA com duas áreas principais visíveis (Núcleo e Chat) e painel de controle acessado pelo botão de configurações.
- Conversa web em streaming com Gemini, histórico local, anexos de imagem/PDF e leitura de arquivos textuais.
- Voz no navegador por Web Speech API; disponibilidade e qualidade dependem do Chrome/Android e dos serviços de voz instalados.
- Pesquisa web condicionada ao binding Cloudflare Browser.
- Tarefas e memórias explícitas por sessão, condicionadas às tabelas D1.
- Notas rápidas e projetos guardados localmente no navegador.
- Aplicação Android nativa com chat, anexos, lembretes locais, leitura pontual de localização, sensores locais, lista de dispositivos Bluetooth pareados e serviço opcional de câmera.
- Serviço Android de câmera compara amostras de luminância localmente. Não reconhece pessoas, armas, veículos, perseguições ou ameaças; pode gerar falsos positivos e negativos.

## Falhas e inconsistências que exigem correção

1. **Cliente Android e Worker não compartilham o mesmo contrato de chat.** O Worker retorna Server-Sent Events; `MainActivity.kt` tenta interpretar a resposta como JSON. O chat nativo falha mesmo com o Worker saudável.
2. **Voz ao vivo nativa não está implementada no Worker atual.** O Android chama `?action=live-token` e `?action=live-tool`, mas essas rotas não existem no `worker.js`. Além disso, a Activity tentava iniciar a sessão de microfone automaticamente ao abrir.
3. **O fluxo de publicação não declara o binding D1 no `wrangler.toml`.** O workflow executa `wrangler deploy` sem adicionar binding D1 por parâmetro. A configuração persistente precisa ser declarada e validada para impedir que uma publicação perca a conexão de banco.
4. **O deploy aplica as migrações 0002 e 0003, mas não garante a 0001.** A etapa de verificação também não confirma a tabela de mensagens e seu índice.
5. **O endpoint de diagnóstico “repair” não executa reparos.** Ele apenas devolve o estado das configurações e informa ações genéricas como executadas. A interface não deve apresentar isso como autorreparo real.
6. **A interface apresenta indicadores não comprovados**, como “SECURE YES”, “monitoramento contínuo” e “self-healing”, embora não exista um sistema de segurança ou recuperação autônoma abrangente.
7. **O editor visual do núcleo e os comandos de alteração estética consomem uma parte grande do código sem contribuir para o uso diário.** Devem ser removidos; o holograma padrão fica preservado.
8. **O serviço de acessibilidade Android permite tocar, digitar e navegar na janela visível, mas o fluxo de ferramentas do Worker não está ligado a essas ações.** Não deve ser anunciado como automação inteligente ativa.
9. **A segurança do Worker ainda depende de identificadores de sessão como segredo de acesso.** Não há autenticação de conta, rate limiting explícito ou camada de autorização por usuário. Não armazenar dados altamente sensíveis até que essa camada seja resolvida.
10. **A integração Windows instala e executa um projeto externo de terceiros.** Deve permanecer opcional, isolada e nunca ser tratada como parte essencial do companheiro diário.

## Prioridades de transformação

### P0 — confiabilidade e honestidade
- Remover o editor de aparência e os comandos para personalizar o holograma.
- Remover indicadores de segurança/autonomia que não correspondem a mecanismos reais.
- Corrigir o contrato de conversa Android para consumir SSE.
- Não iniciar microfone/câmera sem ação explícita do usuário.
- Corrigir o botão de parada da notificação da câmera (o código usa PendingIntent de serviço para uma classe BroadcastReceiver).

### P1 — utilidade diária
- Centralizar conversa, tarefas, lembretes, notas, memória e diagnóstico.
- Criar uma central de emergência com discagem iniciada pelo usuário, sem chamada automática.
- Mostrar claramente quais recursos estão ativos, quais dependem de permissões e quais ainda não existem.
- Manter o núcleo visual fixo e simplificar a navegação.

### P2 — primeira linha de defesa, dentro dos limites reais
- Alertas locais com origem, horário e motivo explícitos.
- Check-in e atalhos de contato de emergência somente com configuração e consentimento.
- Monitoramento de câmera experimental com aviso de limitações, botão de parada persistente e processamento local.
- Nenhuma inferência de ameaça ou acionamento de autoridade sem confirmação humana.
- Futuras integrações de clima, energia, localização e dispositivos somente com fontes e permissões verificáveis.

## Critérios para declarar concluído

- Testes automatizados de Worker, frontend e fluxo de voz aprovados.
- APK Android compilado pelo workflow, se o código nativo for alterado.
- Deploy do Worker confirmado por health check e conversa real.
- D1 com as três tabelas e índices confirmados.
- Nenhuma interface apresenta recursos simulados como ativos.
- Nenhuma câmera, microfone, localização ou ação externa é ativada silenciosamente.
