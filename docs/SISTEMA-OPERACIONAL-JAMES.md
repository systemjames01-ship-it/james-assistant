# Sistema Operacional Jâmes — arquitetura-alvo

## Identidade

Nome oficial do produto: **Sistema Operacional Jâmes**.  
Nome curto da interface: **Jâmes**.

O nome do produto não representa, por si só, um domínio ou endereço web registrado. O endereço curto de acesso será configurado e testado separadamente.

## Princípios de arquitetura

1. **Núcleo central** — identidade, diálogo, contexto, memória autorizada, planejamento e coordenação.
2. **Orquestrador de capacidades** — seleciona ferramentas e módulos por intenção, permissões, disponibilidade e risco.
3. **Módulos especializados** — comunicação, visão, geração de imagens, pesquisa, tarefas, segurança residencial, dispositivos e notificações.
4. **Nós distribuídos** — clientes web/PWA e, futuramente, agentes locais autorizados; cada nó informa capacidades e estado de conectividade.
5. **Continuidade degradada** — funcionalidades locais explicitamente suportadas continuam disponíveis sem rede; não simular acesso ao núcleo remoto quando offline.
6. **Segurança por padrão** — identidade de sessão, autenticação forte para dados privados, permissões explícitas, escopo mínimo, trilha de auditoria e revogação.
7. **Ação supervisionada** — ações físicas, financeiras, de segurança ou com impacto externo exigem autorização apropriada; autonomia não significa acesso irrestrito.

## Camadas

- **Interface e experiência**: núcleo holográfico, comunicação por texto/voz, painéis de estado e acesso de emergência.
- **Identidade e sessão**: autenticação, recuperação segura, dispositivos confiáveis, sessões temporárias e encerramento remoto.
- **Núcleo cognitivo**: roteamento de modelos, contexto, memória, planejamento, verificação e recuperação de falhas.
- **Gateway de ferramentas**: contratos tipados, permissões, limites, timeouts, validação de entradas e resultados.
- **Serviços especializados**: visão, imagem, web, tarefas, segurança, notificações e automação.
- **Conectores de dispositivos**: integrações locais/remotas com consentimento, autenticação e compatibilidade verificada.
- **Infraestrutura**: Worker, D1, armazenamento, filas/eventos, observabilidade, testes e deploy.

## Estado conhecido do projeto

Já existem componentes no repositório para interface web/PWA, comunicação com Worker, memória e tarefas em D1, missões limitadas, geração de imagens, pesquisa web, segurança residencial e recuperação entre dispositivos. A existência de um módulo no código não prova que esteja publicado, conectado ou operacional em produção.

A publicação do Worker depende de o segredo GitHub Actions `CLOUDFLARE_API_TOKEN` estar configurado corretamente. Os deploys e testes de produção precisam ser confirmados antes de declarar recursos operacionais.

## Etapas de conclusão

- [ ] Inventariar módulos existentes e contratos de API.
- [ ] Estabelecer autenticação e identidade unificadas entre dispositivos.
- [ ] Construir o orquestrador modular com catálogo de ferramentas e permissões.
- [ ] Integrar memória/contexto persistentes com controles do proprietário.
- [ ] Implementar nós distribuídos e modo local degradado.
- [ ] Integrar voz, visão, imagem e dispositivos com testes reais.
- [ ] Implementar monitoramento, auditoria, alertas e recuperação.
- [ ] Configurar endereço curto e entrada direta na comunicação.
- [ ] Executar testes de segurança, integração, acessibilidade e carga.
- [ ] Publicar e verificar cada serviço em produção e em dispositivos distintos.

## Critério de conclusão

O Sistema Operacional Jâmes só deve ser declarado pronto quando os módulos anunciados estiverem implementados, protegidos, integrados e verificados em produção. Uma interface visual ou uma resposta de health check isolada não é prova suficiente.
