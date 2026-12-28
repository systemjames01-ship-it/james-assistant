# Jâmes — segurança residencial, edifícios e dispositivos

**Status:** fundação de dados e health check em implementação. Não representa câmeras ou dispositivos já conectados.

## Objetivo
Construir um sistema residencial multi-local (casas, prédio, cômodos e áreas comuns) com inventário, telemetria, eventos, alertas e controle autorizado. A disponibilidade deve ser resiliente, mas nunca será descrita como 100% garantida: energia, Internet, hardware, provedores e limites do Android podem falhar.

## Princípios de segurança
- Monitorar somente propriedades e dispositivos do proprietário ou com autorização documentada.
- Câmeras e microfones devem ter indicadores visíveis, acesso auditável e retenção mínima.
- Não coletar áudio/vídeo ocultamente; não desativar indicadores nem contornar permissões do sistema.
- Não expor câmeras/NVR diretamente à Internet. Preferir rede local segmentada e gateway local com conexão de saída autenticada.
- Cada dispositivo deve ser pareado com identidade criptográfica própria, credenciais rotacionáveis e revogação individual.
- Sessões de chat e IDs de sessão não são autenticação suficiente para comandos físicos.
- Comandos de fechaduras, portões, alarmes, energia ou segurança exigem política por ação, confirmação proporcional, limites e registro auditável. Comandos perigosos não são automatizados sem análise específica.
- A fila de comandos criada na fundação fica bloqueada em aprovação; nenhum atuador será acionado até autenticação forte e adaptador validado.

## Modelo de locais
Hierarquia prevista: proprietário → local (casa/prédio) → área (andar/cômodo) → dispositivo. Um prédio pode conter áreas privadas e comuns com permissões separadas.

## Componentes
1. **Jâmes Core:** conversa, planejamento, alertas, memória e missões.
2. **Gateway local:** serviço na rede da propriedade que descobre e conversa com protocolos suportados sem abrir portas públicas.
3. **Inventário:** locais, áreas, câmeras/NVR, sensores, alarmes, fechaduras, iluminação, energia e dispositivos.
4. **Motor de eventos:** estado, heartbeat, falhas, perda de sinal, bateria, eventos e confirmação.
5. **Políticas:** permissões por pessoa, local, dispositivo e comando; modo casa/ausente/noite/emergência.
6. **Painel:** mapa de áreas, estado dos dispositivos, eventos, histórico e botão de parada/revogação.
7. **Continuidade:** gateway local com operação básica sem Internet, UPS para equipamentos essenciais, watchdog e alertas de falha.

## Etapas de implementação
- **Fase 1 — fundação de dados:** tabelas para locais, dispositivos, eventos e fila de comandos; health check; nenhuma ação física.
- **Fase 2 — identidade e pareamento:** autenticação entre gateway e Worker, chaves por dispositivo, revogação e auditoria.
- **Fase 3 — monitoramento somente leitura:** heartbeats e eventos de sensores/câmeras/NVR; validar compatibilidade de cada equipamento.
- **Fase 4 — painel multi-local:** casas, prédio, cômodos, mapas e estado em tempo real.
- **Fase 5 — automações seguras:** iluminação, climatização e cenas reversíveis; depois dispositivos de segurança com controles reforçados.
- **Fase 6 — continuidade:** gateway local, bateria/UPS, armazenamento local e testes de falha de Internet/energia.
- **Fase 7 — wearable/armadura não armada:** sensores ambientais e biométricos sob consentimento, comunicação, câmera de assistência, localização e proteção passiva. Sem armas, mira, disparo ou funções de combate.

## Requisitos para integração real
Para selecionar protocolos e construir os adaptadores, será necessário inventariar marca/modelo dos equipamentos e a topologia de rede. Protocolos possíveis (não presumidos): ONVIF/RTSP para vídeo, MQTT para telemetria, Matter, Zigbee ou APIs oficiais de fabricantes. Cada integração precisa de prova de compatibilidade no local.

## Critérios de aceite
- Sem pareamento válido, nenhum dispositivo aceita comandos.
- Credenciais e streams não aparecem no frontend, logs ou prompts.
- Perda de gateway/rede/câmera aparece como indisponibilidade, nunca como “tudo seguro”.
- Eventos críticos têm timestamp, origem, severidade e trilha de confirmação.
- Comandos são idempotentes, expiram e podem ser cancelados.
- Revogar um dispositivo interrompe novas ações imediatamente.
- Testes reais demonstram recuperação após reinício e perda de rede.
- O sistema nunca promete vigilância infalível ou substituição de alarmes/serviços profissionais.

## Estado atual
A fundação de esquema e sinalização de prontidão está sendo adicionada. Nenhuma câmera residencial, NVR, fechadura, alarme ou atuador está pareado por esta alteração. O aplicativo Android atual oferece monitoramento local experimental da câmera do próprio telefone, que é diferente de integrar câmeras de segurança residenciais.
