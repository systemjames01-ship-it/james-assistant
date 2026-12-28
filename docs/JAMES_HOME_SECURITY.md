# Jâmes — Segurança residencial e integração física

## Objetivo

Evoluir o Jâmes para atuar como central assistiva de segurança e automação de residências, prédios e ambientes autorizados. A arquitetura deve funcionar mesmo quando o provedor de IA estiver indisponível: alarmes, fechaduras e controladores certificados continuam operando localmente.

## Estado desta entrega

Esta etapa adiciona a primeira camada de backend para inventário residencial autenticado e fila de comandos com aprovação.

- Cadastro de locais e dispositivos (câmeras, sensores, alarmes, fechaduras, iluminação, TV, medidores e bridges).
- Registro de eventos e severidade.\n- Motor de incidentes: eventos `warning` e `critical` geram ocorrências persistentes automaticamente, exibidas no painel residencial.
- Fila de solicitações de comando com estado inicial `pending_approval`, idempotência e expiração.
- Aprovação ou rejeição explícita pelo proprietário.
- Autenticação obrigatória por segredo `JAMES_OWNER_API_KEY` (mínimo de 32 caracteres), enviado como `Authorization: Bearer ...`.
- A API não expõe inventário sem autenticação.

**Limite importante:** esta etapa não recebe vídeo, não acessa a rede local, não pareia dispositivos e não executa comandos físicos. Aprovar um item apenas muda o estado da fila; não aciona uma fechadura, alarme ou equipamento. Não declare câmeras monitoradas até que um adaptador real esteja conectado e validado.

## API inicial

Base: `https://james-ai.systemjames01.workers.dev/?action=home`

Todas as chamadas exigem `Authorization: Bearer <JAMES_OWNER_API_KEY>`.

- `GET ?action=home` — lista locais cadastrados.
- `GET ?action=home&siteId=<id>` — local e dispositivos.
- `POST` com `operation=createSite`, `createDevice`, `recordEvent`, `acknowledgeIncident`, `resolveIncident`, `requestCommand`, `approveCommand` ou `rejectCommand`.\n- `recordEvent` cria incidente automaticamente para severidade `warning` ou `critical`; `GET` de um local retorna dispositivos, eventos e incidentes abertos.

Tipos de dispositivo e comandos são allowlisted no backend. A fila de comandos nunca executa o dispositivo nesta etapa.

## Configuração obrigatória antes de usar

No Cloudflare Worker `james-ai`, cadastrar o secret `JAMES_OWNER_API_KEY` com um valor aleatório forte de pelo menos 32 caracteres. Não reutilizar a chave Gemini, o token Cloudflare, senha da casa ou senha de câmera. Nunca colocar esse segredo no frontend, GitHub, repositório, logs ou conversa.

A publicação ainda depende de `CLOUDFLARE_API_TOKEN` no GitHub Actions. Reutilizar o segredo já existente; não criar token de deploy novo a cada alteração.

## Arquitetura-alvo por fases

1. **Fundação:** inventário autenticado, eventos, trilha de auditoria, aprovação e testes.
2. **Ponte local:** serviço local em hardware dedicado (por exemplo, mini-PC ou SBC), com conexão de saída autenticada ao Worker; não expor câmeras ou painéis diretamente à Internet.
3. **Câmeras:** integração por protocolos documentados e credenciais individuais; processamento local quando possível; detecção de movimento/zonas/eventos; retenção mínima e acesso restrito.
4. **Sensores e automação:** integração via Home Assistant/MQTT/Matter/Zigbee ou APIs oficiais, conforme dispositivos reais. Comandos críticos exigem confirmação contextual e regras locais.
5. **Disponibilidade:** watchdogs, health checks, filas duráveis, backups, alertas de falha, no-break e modo degradado local. Nenhuma IA pode prometer 100% de uptime.
6. **Dispositivo vestível/armadura:** começar com sensores ambientais, telemetria, câmera, microfone, comunicação, HUD/indicadores e proteção passiva. Sem armas, disparadores ou automação de força.

## Segurança obrigatória

- MFA nas contas administrativas e chaves distintas por ambiente/dispositivo.
- Rede IoT segmentada; câmeras sem exposição pública; VPN ou túnel autenticado para acesso remoto.
- Permissões mínimas, rotação/revogação de credenciais, rate limits e logs sem segredos.
- Fechaduras, alarmes contra incêndio, gás e intrusão devem manter controles locais e manuais.
- Confirmação humana para destrancar portas, desarmar alarmes, abrir portões ou ações com risco a pessoas.
- Privacidade: câmeras e microfones somente em áreas próprias/autorizadas, com sinalização e retenção proporcional.

## Critério de conclusão

A funcionalidade só será considerada pronta após teste real de cada modelo de câmera/sensor/controlador, pareamento seguro, operação local sem Internet, recuperação após queda de energia/rede, trilha de auditoria, controles de acesso e teste de falha. A presença do cadastro no banco não significa que um dispositivo esteja conectado.
