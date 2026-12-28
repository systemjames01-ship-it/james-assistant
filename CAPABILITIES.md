# Jâmes — Matriz de capacidades

Atualizado em 28/12/2026. Este documento diferencia recursos presentes, recursos condicionados a serviços externos e integrações ainda não implementadas.

## Disponível na aplicação
- Conversa textual com resposta em fluxo e contexto de conversa.
- Histórico de conversas no dispositivo, pesquisa e criação de novas conversas.
- Preferências de estilo de resposta e instruções pessoais locais.
- Renderização segura básica de Markdown, links e blocos de código.
- Entrada de imagens e análise visual pelo modelo conectado.
- Entrada de PDFs como conteúdo multimodal e leitura local de arquivos de texto/código.
- Conversa por voz usando reconhecimento e síntese de voz disponíveis no navegador.
- Criação de imagens pelo endpoint visual do Worker, condicionada ao acesso do projeto ao modelo.
- Tarefas e memórias explícitas por sessão, quando D1 e suas migrações estão disponíveis.
- Projetos do laboratório e notas rápidas locais.
- Painel de controle com diagnóstico, sensores, estado do sistema e central de emergência.
- Atalhos de discagem para 190, 192 e 193 na PWA e no Android; o discador abre e exige confirmação do usuário.
- Consulta pontual da localização atual, após permissão, para que o usuário abra o mapa e compartilhe por conta própria.
- No Android nativo, ditado de mensagem por serviço de reconhecimento do sistema; o chat consome o fluxo SSE do Worker.

## Dependente de configuração e verificação de produção
- Pesquisa web: requer binding Browser no Cloudflare Worker.
- Dados públicos estruturados: previsão meteorológica e qualidade do ar (Open-Meteo), terremotos globais ou em raio aproximado de 500 km (USGS), eventos naturais observados por satélites (NASA EONET) e atividade geomagnética/alertas de clima espacial (NOAA SWPC, índice Kp e alertas recentes). Os adaptadores são públicos e sem chave; dados dependem da disponibilidade dos provedores e não substituem medições locais.
- Histórico, tarefas e memórias sincronizados: requer binding D1 e migrações aplicadas.
- Geração de imagens: requer chave Gemini no Worker e acesso efetivo ao modelo de imagem.
- Publicação de atualizações do Worker: requer credenciais Cloudflare no GitHub Actions.

## Fundação de segurança residencial em preparação\n- O backend passa a preparar um inventário estruturado de locais, dispositivos, eventos de segurança e fila de comandos com aprovação obrigatória. Essa base de dados não significa que câmeras, alarmes ou dispositivos residenciais estejam conectados.\n- Nenhum comando será executado por essa fila até existir pareamento autenticado, autorização explícita por dispositivo, adaptador de protocolo validado e trilha de auditoria.\n- Integração real com câmeras/NVR, alarmes, fechaduras, iluminação, sensores e automação residencial permanece pendente de levantamento dos equipamentos e testes no local.\n\n## Ainda não conectado — não apresentar como ativo
- Execução isolada de Python e análise de dados com ambiente computacional.
- Conectores de serviços externos (e-mail, calendário, armazenamento, documentos e mensageria).
- Integrações externas de agenda, contatos e automações que executem ações fora do aparelho.
- Conversa nativa contínua de voz bidirecional em tempo real. O app Android oferece ditado pontual, não escuta permanente.
- Geração e edição de vídeo.
- Sincronização de projetos, notas e preferências entre dispositivos.
- Ferramentas de navegação/ações autenticadas em contas externas.
- Compartilhamento de conversas e exportação avançada de documentos.
- Execução de código, acesso remoto a dispositivos e controle de sistemas operacionais.

## Autonomia de missões (publicada em 28/12/2026)

O Worker possui um executor de missões com allowlist explícita: diagnóstico, pesquisa pelo Browser conectado, criação de tarefas D1 e consulta a dados públicos estruturados (Open-Meteo, USGS, NASA EONET e NOAA SWPC). O planejamento usa o modelo configurado com raciocínio `high`, registra a missão e checkpoints por sessão e apresenta os resultados reais das ferramentas no painel de controle. O chat também está recebendo seleção automática de dados públicos em linguagem natural nesta etapa de implementação.

Limites atuais: não existe shell remoto, execução geral de código, controle geral do Android/TV/câmeras, acesso a contas privadas sem OAuth nem gateway genérico para URLs arbitrárias. A especificação de segurança e os critérios de aceite estão em [docs/AUTONOMY_AND_RESILIENCE.md](docs/AUTONOMY_AND_RESILIENCE.md).

## Arquitetura-alvo por etapas
1. Consolidar Núcleo, Chat e Configurações; garantir histórico e anexos.
2. Verificar e ativar Worker, Browser e D1 em produção.
3. Adicionar execução segura de código/análise de dados com sandbox isolado e limites.
4. Adicionar conectores com permissões por serviço e confirmação para ações sensíveis.
5. Implementar agenda, lembretes e automações com auditoria, consentimento e opção de desfazer.
6. Implementar voz em tempo real e sincronização segura entre dispositivos.

## Limite de compatibilidade
Jâmes é um produto independente e não pode copiar o modelo GPT, a infraestrutura privada ou todos os recursos proprietários do ChatGPT por simples alteração de interface. A meta é oferecer um conjunto comparável de fluxos úteis por meio de modelos, APIs, serviços e conectores compatíveis, indicando sempre o que está realmente conectado.

## Laboratório portátil Android (3.1.0)

- Diagnóstico local de sensores: acelerômetro, giroscópio, magnetômetro, luz, proximidade e pressão, conforme o hardware. As leituras são exibidas localmente e não são enviadas ao servidor.
- Monitoramento de câmera opcional: o usuário inicia a câmera traseira por um serviço Android em primeiro plano, com notificação persistente e comando de parada. O processamento compara amostras de luminância localmente para detectar mudanças relevantes; nenhuma imagem ou áudio é armazenado ou transmitido pelo serviço.
- O monitor não é um sistema de vigilância certificado, não garante detecção de pessoas/objetos e não reinicia automaticamente após encerramento pelo sistema. A disponibilidade com tela bloqueada depende do Android e do fabricante; deve ser validada em aparelho real.
- A interface web oferece acesso à câmera em primeiro plano apenas enquanto o navegador mantém a página ativa.
- A central de emergência oferece discagem manual e consulta pontual de localização; não detecta ameaças nem aciona autoridades.
- O monitor Android de câmera faz detecção simples de mudanças de luminância, sem reconhecimento semântico de pessoas, veículos ou ameaças.
- O chat Android usa o contrato SSE do Worker; a voz é ditado sob demanda. O microfone não inicia automaticamente ao abrir o app.
- O editor visual do núcleo e os comandos de alteração estética foram removidos.

- Recursos adicionais no laboratório web: localização pontual com consentimento, seletor Bluetooth, bateria quando exposta pelo navegador e Screen Wake Lock. Compatibilidade depende do navegador e do dispositivo.
