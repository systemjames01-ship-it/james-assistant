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

## Pareamento de sessão entre aparelhos (primeira implementação)

A interface web/PWA agora oferece **Sincronizar entre dispositivos** nas configurações:

1. No aparelho que já contém a conversa, gere um código de pareamento.
2. Copie o código para o segundo aparelho e cole no mesmo painel.
3. O segundo aparelho consome o código uma única vez e passa a usar o mesmo identificador de sessão no D1.
4. Histórico, memórias e tarefas vinculados a essa sessão passam a ser compartilhados pelo núcleo central.

O código tem 256 bits aleatórios, é armazenado no banco apenas como hash, expira em 10 minutos e não pode ser reutilizado. Ele funciona como uma credencial temporária: trate-o como senha e não o publique. O código não é uma conta permanente nem substitui autenticação do proprietário. Quem já possui o identificador da sessão pode solicitar um código; portanto, esta etapa é um mecanismo de transferência explícita entre aparelhos confiáveis, não um sistema completo de login/recuperação de conta.

## Limites que ainda impedem declarar o objetivo concluído

1. **Conta e identidade permanente:** o pareamento temporário de sessão já existe na interface web/PWA, mas ainda não existe conta autenticada do proprietário, lista de dispositivos confiáveis, revogação individual ou recuperação de conta. O código temporário transfere uma sessão; não substitui autenticação.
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
