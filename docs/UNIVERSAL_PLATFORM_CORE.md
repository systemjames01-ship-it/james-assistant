# Arquitetura universal do Jâmes

## Objetivo

O Jâmes deve ter uma única identidade e um único núcleo de inteligência, memória e ferramentas, acessível por clientes independentes. Android, navegador, computador e televisão são pontos de acesso; nenhum deles é o dono do sistema.

## Arquitetura-alvo

```text
Android ─────┐
Web/PWA ─────┤
Windows ─────┤
macOS/Linux ─┼── HTTPS / API versionada ── Jâmes Core (Cloudflare Worker)
TV/TV box ───┤                               ├── IA e raciocínio
iOS/iPadOS ──┘                               ├── memória e histórico (D1)
                                              ├── tarefas e missões
                                              ├── integrações autorizadas
                                              └── política de segurança
```

Todos os clientes devem consumir contratos de API comuns. Capacidades locais (microfone, câmera, sensores, notificações e dispositivos) permanecem no cliente que as possui e só podem ser usadas após consentimento explícito do usuário.

## Estado confirmado no repositório

- Existe uma interface web/PWA com manifesto instalável e Service Worker.
- Existe um cliente Android nativo em Kotlin.
- Os dois clientes apontam para o Worker central `james-ai`.
- O Worker persiste conversas, tarefas e memórias no D1 quando recebe o mesmo identificador de sessão.
- O contexto de dispositivo agora reconhece Android, web, desktop, Windows, macOS, Linux, iOS/iPadOS e TV conectada.
- Os testes do Worker incluem os novos tipos de plataforma.

## Limites que ainda impedem declarar o objetivo concluído

1. **Identidade entre dispositivos:** os clientes atuais criam/guardam identificadores de sessão localmente. Não existe neste repositório um fluxo seguro de conta do proprietário, pareamento de dispositivo ou recuperação de sessão entre dispositivos. Compartilhar apenas um identificador de sessão não é autenticação e não deve ser usado como solução.
2. **Clientes nativos adicionais:** não há ainda clientes próprios completos para Windows, macOS, Linux, iOS ou sistemas de TV.
3. **Voz e mídia entre dispositivos:** não existe uma camada universal de roteamento de áudio/vídeo entre aparelhos; as permissões e APIs variam por sistema.
4. **Integrações físicas:** cada câmera, TV, alto-falante ou dispositivo residencial exige compatibilidade, descoberta e autorização específicas. O Jâmes não pode presumir acesso a dispositivos próximos.
5. **Disponibilidade e independência:** o núcleo atual depende de serviços em nuvem e do provedor de IA configurado. Não é um sistema offline nem independente de fornecedores externos.
6. **Publicação:** cada cliente precisa de seu próprio processo de distribuição e assinatura. A publicação web não instala automaticamente um aplicativo nativo em todos os dispositivos.

## Regras obrigatórias para a implementação

- Manter uma API central versionada e compatível com os clientes existentes.
- Implementar autenticação do proprietário antes de criar sincronização multi-dispositivo.
- Parear novos dispositivos com códigos de uso único, expiração curta, limitação de tentativas e revogação individual.
- Nunca usar identificadores previsíveis ou IDs de sessão como credenciais.
- Separar identidade da conta, sessão de conversa e identidade do dispositivo.
- Aplicar autorização por dispositivo e por capacidade (microfone, câmera, localização, automação).
- Não guardar chaves, tokens, senhas ou credenciais no repositório, nos clientes ou nos logs.
- Preservar o histórico e os dados existentes durante migrações; não executar migrações destrutivas sem plano de reversão.
- Manter o cliente web como acesso universal de fallback, mas sem afirmar que o Jâmes depende do Chrome: deve funcionar em navegadores compatíveis de diferentes fabricantes.
- Criar testes de contrato compartilhados para todos os clientes antes de ampliar a distribuição.

## Sequência de entrega

1. Compatibilidade de plataforma e contrato comum do núcleo.
2. Identidade segura do proprietário, pareamento e revogação de dispositivos.
3. Migração controlada de sessões, memórias, tarefas e preferências para a identidade da conta.
4. Cliente web/PWA responsivo validado em navegadores móveis, desktop e navegadores de TV compatíveis.
5. Clientes nativos adicionais, começando pelos sistemas com maior cobertura e distribuição gratuita.
6. Camada de integrações para áudio, vídeo, casa e dispositivos, sempre com consentimento e controles.
7. Testes de segurança, recuperação, disponibilidade e publicação por plataforma.

## Critério de conclusão

A arquitetura só pode ser chamada de universal quando o proprietário conseguir autenticar e parear um segundo dispositivo, continuar nele a mesma conversa e acessar as mesmas memórias e tarefas, revogar o dispositivo remotamente e usar os clientes suportados sem depender de um navegador ou fabricante específico. Até lá, esta documentação descreve o estado real e o trabalho pendente; não declara funções ainda inexistentes como concluídas.
