# Jâmes — Visão do Projeto

**Criador e proprietário:** Jamerson Ramos  
**Missão:** construir um companheiro digital confiável para o uso diário, inspirado na experiência ficcional do J.A.R.V.I.S., com conversa natural, ferramentas úteis, memória autorizada, percepção sob demanda e apoio inicial em situações de risco — sempre usando componentes reais, seguros e verificáveis.

## Princípio central

Jâmes não deve ser apenas uma caixa de chat nem um painel de vaidade. Deve funcionar como companheiro de rotina: compreender pedidos, manter contexto autorizado, organizar tarefas, lembrar compromissos, pesquisar quando conectado, analisar arquivos e ajudar a reagir com clareza diante de situações importantes. A identidade holográfica permanece fixa e subordinada à utilidade.

A inspiração Stark é estética e conceitual; não se deve afirmar que tecnologias ficcionais (hologramas volumétricos livres, armaduras super-humanas, autonomia irrestrita) já existem no produto.

## Experiência desejada

1. **Núcleo ao vivo:** esfera/estrutura neural holográfica, HUD com métricas reais, estados de sistema, animações suaves, áudio e presença visual marcante.
2. **Comunicação:** conversa por texto e voz em português do Brasil, respostas em streaming, entrada de imagens e fala de resposta.
3. **Rotina e segurança:** tarefas, lembretes, notas, memória, diagnóstico do aparelho, atalhos de emergência e consulta de localização com consentimento.
4. **Laboratório de criação:** espaço para transformar ideias de Jamerson em projetos de engenharia, dispositivos, automações, software, protótipos e planos de teste.

## Capacidades a construir por etapas

- Conversação natural e streaming resiliente.
- Voz bidirecional com indicador claro de microfone ativo e opção imediata de desligar.
- Visão por câmera e análise de imagens anexadas, sempre com consentimento.
- Memória persistente com controles de consulta, edição e exclusão.
- Pesquisa na web com fontes verificáveis e indicação explícita quando a busca não estiver conectada.
- Análise de documentos, código, pesquisas e dados com sínteses executivas.
- Planejamento de projetos e geração de código com testes automatizados.
- Execução em sandbox isolada; nunca executar código arbitrário no dispositivo do usuário sem autorização e ambiente seguro.
- Integrações com dispositivos e automações por conectores/gateways explícitos, com permissões e logs.
- Diagnósticos honestos de conexão e recuperação de falhas transitórias, sem alegar autorreparo que não existe.
- Futuras experiências espaciais/3D e integração com hardware físico, conforme dispositivos e APIs reais disponíveis.

## Regras de engenharia

- Não simular capacidades inexistentes nem mostrar um estado como ONLINE sem confirmação do serviço.
- Não expor chaves, tokens ou segredos no frontend, no repositório ou em logs.
- Toda ação externa deve ser autorizada, rastreável e reversível quando possível.
- Mudanças devem passar por testes; deploy só é considerado concluído após health check e teste funcional.
- A interface web e o Worker Cloudflare têm ciclos de publicação diferentes. Uma mudança no GitHub não significa, por si só, que o Worker já foi atualizado.
- Não pedir que Jamerson refaça configurações já existentes. Primeiro inspecionar o repositório, workflows, bindings e histórico.
- Manter a identidade holográfica fixa, sem editor de aparência, e priorizar os fluxos diários.

## Infraestrutura existente

- Repositório: `systemjames01-ship-it/james-assistant`
- Aplicação web: `https://systemjames01-ship-it.github.io/james-assistant/`
- Cloudflare Worker: `https://james-ai.systemjames01.workers.dev`
- Worker: `james-ai`
- Provedor de IA: Gemini via segredo `GEMINI_API_KEY`
- Deploy Worker: workflow `.github/workflows/deploy-james-v21.yml`
- Memória/tarefas: Cloudflare D1, quando o binding e as migrações estiverem ativos.

## Estado registrado em 2026-12-05

- Interface atual tem três áreas: núcleo, comunicação e controle.
- Foi adicionado um Laboratório de Criação com quatro atalhos interativos: projetar armadura/exoesqueleto, criar dispositivo, construir automação e analisar ideia.
- O Laboratório envia o comando escolhido para a aba de comunicação, para que Jâmes ajude a desenvolver o projeto.
- Foi corrigido o failover do Worker: resposta HTTP 503 agora troca imediatamente para o próximo modelo em vez de gastar todas as tentativas na rota indisponível.
- O teste automatizado de failover passou no workflow de deploy.
- Foi removido o workflow Cloudflare duplicado; o fluxo principal de produção é `deploy-james-v21.yml`.
- **Bloqueio de publicação do Worker:** o workflow principal validou os testes, mas falhou na etapa de credenciais porque não encontrou `CLOUDFLARE_API_TOKEN` (ou um dos aliases aceitos). Migrações e publicação foram puladas. Nenhum deploy do Worker deve ser declarado concluído até que o segredo exista e o health/chat smoke test passe.
- A interface web teve publicação bem-sucedida no commit que introduziu o Laboratório; confirmar a execução mais recente do Pages antes de declarar o último commit publicado.

## Próxima sequência de trabalho

1. Concluir e verificar a publicação web mais recente.
2. Resolver uma única vez a credencial do deploy Cloudflare sem recriar projeto ou banco.
3. Publicar Worker, aplicar migrações existentes e validar health + conversa real.
4. Expandir o Laboratório com projetos salvos, anexos/documentos e painéis de progresso.
5. Implementar análise de documentos/dados e planejamento de projetos.
6. Conectar sandbox de execução e ferramentas externas somente depois de configurar e testar os serviços correspondentes.
7. Evoluir a interface para visualização 3D/espacial e integração gradual com hardware.



## Atualização 2026-12-05 — Jâmes 5.1

- Criada a Oficina de Projetos no Laboratório de Criação.
- Projetos podem ser registrados localmente com nome, tipo, descrição e etapa de evolução: Conceito, Pesquisa, Projeto técnico, Protótipo, Testes ou Concluído.
- Cada projeto salvo pode ser retomado em uma nova conversa com contexto estruturado.
- Criado o Modo Imersivo, que usa tela cheia quando o navegador oferece suporte.
- Corrigido o registro dos eventos dos quatro módulos do Laboratório: todos os atalhos recebem interação.
- Os projetos desta versão são armazenados no navegador do dispositivo; sincronização em nuvem permanece como trabalho futuro.
- Cache de assets atualizado para versão 5.1.


## Atualização 2026-12-05 — Jâmes 5.2 / Universo Pessoal

- Redesenhada a entrada do Núcleo como recepção do universo pessoal de Jamerson, com saudação contextual, núcleo visual, mensagem acolhedora e atalhos de acesso.
- Adicionados atalhos diretos para Comunicação, Laboratório, Captura de Ideias e Central de Controle.
- Adicionado Modo Pausa, que reduz estímulos e pausa animações selecionadas sem desligar o sistema.
- Atualizada a identidade visual do ícone PWA para um núcleo Jâmes ciano com órbitas, sem acentos dourados.
- Manifest e favicon passam a usar o SVG existente/atualizado, eliminando referências a ícones PNG que não estavam no diretório icons.
- Mantidas as três áreas funcionais existentes e as capacidades anteriores.
- A preferência estética inclui acolhimento, baixa fricção, movimento suave, responsividade e respeito à preferência do sistema por movimento reduzido.


## Atualização 2026-12-05 — Jâmes 6.0 / Sala holográfica

- A experiência inicial passa a abrir diretamente no canal de comunicação, dentro de uma sala holográfica persistente.
- A composição usa ciano, azul elétrico, branco frio, transparências, linhas técnicas e painéis com diagramas vetoriais; foram removidos os acentos dourados e a antiga recepção com frases de efeito.
- A sala de comunicação reúne o chat, atalhos para núcleo/engenharia, painel visual, utilitários e controles de voz, anexos, pesquisa web e geração de imagem.
- Pesquisa web pode ser solicitada explicitamente pelo botão; a execução depende do binding Cloudflare Browser. Se não estiver conectado, Jâmes deve informar que a pesquisa não pôde ser realizada.
- Adicionado endpoint de geração de imagens via Gemini Nano Banana 2.1, usando o segredo GEMINI_API_KEY no Worker. A disponibilidade real depende de acesso do projeto ao modelo e da publicação do Worker.
- Anexos continuam limitados a imagens JPG, PNG e WebP de até 5 MB cada; análise de documentos e outras ferramentas avançadas ainda não equivalem à paridade completa com o ChatGPT.
- A conversa permanece no centro da interface enquanto os painéis laterais oferecem diagramas, indicadores e atalhos; no celular, os painéis se reorganizam para preservar o canal de conversa.
- A nova identidade PWA usa somente a paleta holográfica ciano/azul.
- A personalidade do Worker foi ajustada para evitar slogans, saudações artificiais e frases motivacionais prontas.
- **Publicação:** o frontend é publicado pelo GitHub Pages. O endpoint de imagem e a alteração explícita da busca exigem o deploy atualizado do Worker; validar o workflow e o health check antes de declarar essas capacidades ativas.


## Atualização 2026-12-05 — Jâmes 6.1 / Camada de espaço pessoal

- Adicionada uma dock flutuante de acesso rápido para abrir o painel do espaço, capturar notas, acessar projetos e ativar o modo pausa.
- O painel do espaço reúne indicadores reais já expostos pela interface, atalhos para comunicação/laboratório/pesquisa/criação visual e captura rápida de notas.
- Notas rápidas e posição do painel são armazenadas localmente no navegador. Não há sincronização em nuvem nesta etapa.
- O painel pode ser arrastado em telas maiores; em celulares, adapta-se à largura e à área segura da tela.
- O modo pausa reduz estímulos visuais e desacelera animações sem interromper a sessão ou desativar os serviços.
- Atalho de teclado: Ctrl + Shift + J abre/fecha o painel do espaço.
- A camada é modular e não substitui nem recria o Worker; os recursos de pesquisa e imagem continuam dependentes das integrações e do deploy do Worker já documentados.


## Jâmes 7.0 — Arquitetura de assistente pessoal

- Navegação reorganizada: Núcleo (entrada/voz), Chat (espaço de conversação com histórico lateral) e Configurações/Controles.
- A aba Chat recebe arquivo local de conversas, busca no histórico e nova conversa.
- Preferências de resposta (equilibrada, concisa ou detalhada), instruções pessoais e leitura em voz alta ficam configuráveis e armazenadas localmente.
- O chat amplia a entrada de arquivos para imagens, PDFs e arquivos de texto/código comuns.
- Recursos existentes preservados: visão por imagem, pesquisa web condicionada ao binding Browser, geração de imagem condicionada ao acesso do modelo, histórico persistente D1, tarefas, memórias explícitas e diagnósticos.
- Não se afirma paridade total com ChatGPT: execução Python isolada, conectores externos, sincronização de projetos, geração de vídeo, voz em tempo real de baixa latência e ações de terceiros ainda exigem serviços e integrações próprias.


## 7.1 — Organização Chat / experiência de assistente
- A tela inicial é o Núcleo; a segunda área é o Chat; a terceira é Configurações.
- A barra superior contém atalho direto para configurações.
- O Chat inclui arquivo de conversas no dispositivo, pesquisa, nova conversa, Markdown básico seguro e suporte de entrada a PDF e arquivos de texto/código.
- A interface de preferências permite estilo de resposta, instruções pessoais, fala de respostas e redução de movimento.

## Atualização 2026-12-06 — Jâmes 9.0 / Estúdio de engenharia e laboratório portátil

- O editor visual anterior foi substituído por um estúdio que reutiliza a estrutura DOM e os estilos do holograma original da tela Núcleo. A visualização de edição deixa de usar um desenho CSS separado.
- Os ajustes de cor, brilho, escala, quantidade/intensidade das órbitas, camadas neurais, espessura, nós, densidade de conexões e movimento são aplicados simultaneamente à visualização do estúdio e ao núcleo da interface.
- A configuração pode ser salva localmente no aparelho. A alteração de aparência por comando de texto foi ampliada para cores, estruturas e alguns parâmetros.
- Adicionado Laboratório Portátil com acesso consentido à câmera traseira em primeiro plano e leitura de orientação do dispositivo quando o navegador oferece suporte.
- Limitações explícitas: esta versão web não mantém a câmera ativa com a tela bloqueada nem em segundo plano; sensores variam conforme navegador/aparelho; a nova geometria Reactor/Orbital/Minimal é uma transformação da estrutura existente, não um modelo 3D de engenharia. Não declarar vigilância contínua nem sensores universais.
- Próximo trabalho: validar visualmente em Android real; melhorar o renderizador para geometria 3D/Canvas/WebGL com parâmetros editáveis completos; criar aplicativo Android nativo com serviço de câmera em primeiro plano, notificações e controles de privacidade para monitoramento contínuo; integrar sensores adicionais conforme APIs suportadas.

## Atualização 2026-12-06 — Estúdio de núcleo 9.2 e Laboratório Android

- A prévia do estúdio é construída a partir da mesma árvore DOM do núcleo principal e dos mesmos estilos. O núcleo principal e a instância de edição recebem o mesmo conjunto de variáveis de renderização em cada alteração.
- A malha neural é gerada proceduralmente em SVG com 84 pontos e conexões curvas determinísticas; não é mais o conjunto simplificado de 12 pontos desenhados manualmente.
- O inspetor inclui dimensões neurais, curvatura e ângulo das camadas, densidade/velocidade de conexões, controle individual de inclinação/rotação/tamanho das quatro órbitas, grade, mira, feixes, etiquetas, marcadores, partículas e identidade visual.
- A biblioteca de arquiteturas inclui neural, reator, orbital, minimalista, cristal fotônico, plasma, dupla hélice, matriz de circuitos, campo quântico e núcleo estelar. Os estilos são variantes visuais CSS/SVG do renderizador web; não são modelos CAD nem malhas 3D físicas.
- O app Android adiciona um painel de leituras locais de acelerômetro, giroscópio, campo magnético, luz, proximidade e pressão, apenas para sensores presentes e com ativação explícita.
- O app Android adiciona serviço de câmera em primeiro plano, iniciado pelo usuário enquanto o app está visível, com notificação persistente e ação para parar. O serviço compara amostras de luminância no próprio aparelho e emite notificação de movimento; não grava nem transmite imagens/áudio.
- O serviço não reinicia automaticamente após ser encerrado pelo sistema. A câmera em segundo plano/tela bloqueada depende do fabricante, versão do Android, permissão e política de foreground service; precisa ser testada no aparelho real.
- Limites: sem validação em aparelho físico, não declarar compatibilidade universal. O navegador web não mantém câmera ativa com tela bloqueada; o serviço nativo é o caminho para testar monitoramento com tela bloqueada. Sensores e alertas dependem do hardware, permissões e otimização de bateria.

- Incremento 9.3: o laboratório web também oferece consulta pontual de localização, seletor Bluetooth, leitura de bateria quando suportada e Screen Wake Lock. Os recursos são acionados por gesto explícito; localização permanece no painel local e o bloqueio de tela é liberado ao fechar a janela.
- Comandos em linguagem natural podem alterar uma seleção maior de parâmetros do núcleo e atualizar os controles do estúdio já aberto.

## Atualização 2026-12-06 — Estúdio 9.4 e execução de monitoramento

- O lançador de janelas foi colocado acima da camada de janelas para permitir abrir/alternar módulos sem precisar fechar a janela atual.
- O monitor nativo usa wake lock parcial de até 8 horas para manter a CPU processando amostras enquanto o serviço está ativo. Isso aumenta o consumo de bateria e não supera políticas específicas do fabricante.
- Versão Android atualizada para 3.1.2; build e testes devem ser confirmados na execução correspondente.

- Incremento Android 3.1.3: painel nativo permite solicitar uma posição atual e consultar nomes de dispositivos Bluetooth já pareados. Não realiza rastreamento contínuo, varredura de Bluetooth ou pareamento automático; os dados permanecem no dispositivo.

- Incremento 9.5: o estúdio controla também a cor interna do ambiente e a densidade real da malha (reduzindo o número de pontos e conexões visíveis), além de sincronizar cores específicas via comandos naturais.
- A suíte Chromium agora verifica equivalência de cor, cor de fundo, quantidade de órbitas, densidade de pontos, abertura simultânea de janelas e maximizar/restaurar.


## Atualização 2026-12-24 — Companheiro diário e apoio à segurança

- Removido o Estúdio de Aparência: não há mais editor de cores, geometrias, órbitas, brilho ou comandos para personalizar o holograma. A identidade visual padrão permanece.
- A área de controle recebe uma Central de Segurança e Emergência com atalhos manuais para Polícia Militar (190), SAMU (192) e Bombeiros (193). Cada atalho abre o discador; o usuário confirma a ligação.
- A localização pode ser consultada somente após toque e autorização. O Jâmes apresenta um link de mapa para o usuário decidir se deseja compartilhar; não envia a localização automaticamente.
- Removidos rótulos que sugeriam proteção garantida, monitoramento contínuo ou autorreparo geral. Diagnóstico informa apenas o estado efetivamente reportado pelos serviços.
- O app Android deixa de solicitar uma sessão de microfone automaticamente ao abrir. A entrada por voz usa ditado pontual do Android, e o chat nativo foi adaptado para consumir o SSE retornado pelo Worker.
- Corrigido o PendingIntent da ação “Parar câmera” para usar broadcast, conforme o tipo real do receiver.
- Wrangler declara explicitamente o binding D1. O workflow aplica as migrações versionadas e verifica tabelas/índices antes de publicar o Worker.
- Limite essencial: a câmera Android ainda compara mudanças de luminância; não reconhece ameaças nem substitui alarme, vigilância profissional ou serviços de emergência. Nenhum alerta de segurança pode ser tratado como garantia de proteção.
