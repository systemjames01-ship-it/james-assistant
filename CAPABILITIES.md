# Jâmes — Matriz de capacidades

Atualizado em 06/12/2026. Este documento diferencia recursos presentes, recursos condicionados a serviços externos e integrações ainda não implementadas.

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
- Painel de configurações, sensores, diagnósticos e estado do sistema.

## Dependente de configuração e verificação de produção
- Pesquisa web: requer binding Browser no Cloudflare Worker.
- Histórico, tarefas e memórias sincronizados: requer binding D1 e migrações aplicadas.
- Geração de imagens: requer chave Gemini no Worker e acesso efetivo ao modelo de imagem.
- Publicação de atualizações do Worker: requer credenciais Cloudflare no GitHub Actions.

## Ainda não conectado — não apresentar como ativo
- Execução isolada de Python e análise de dados com ambiente computacional.
- Conectores de serviços externos (e-mail, calendário, armazenamento, documentos e mensageria).
- Agendamentos, lembretes e automações que executem ações externas.
- Voz nativa em tempo real de baixa latência, independente do reconhecimento de voz do navegador.
- Geração e edição de vídeo.
- Sincronização de projetos, notas e preferências entre dispositivos.
- Ferramentas de navegação/ações autenticadas em contas externas.
- Compartilhamento de conversas e exportação avançada de documentos.
- Execução de código, acesso remoto a dispositivos e controle de sistemas operacionais.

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

- Recursos adicionais no laboratório web: localização pontual com consentimento, seletor Bluetooth, bateria quando exposta pelo navegador e Screen Wake Lock. Compatibilidade depende do navegador e do dispositivo.
- O estúdio visual web mantém controles sincronizados com comandos de aparência feitos no chat.
