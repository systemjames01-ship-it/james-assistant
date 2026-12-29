# Jâmes — Assistente pessoal diário

Jâmes é o assistente pessoal de Jamerson Ramos, construído como PWA instalável, Cloudflare Worker e camada Android nativa.

A prioridade é utilidade real no cotidiano: conversa, tarefas, lembretes, notas, memória autorizada, percepção sob demanda, diagnóstico do aparelho e apoio rápido em emergências. O núcleo holográfico permanece como identidade visual fixa; não há editor estético.

O microfone, a câmera e a localização exigem ação e permissão explícitas. Recursos de segurança são auxiliares e experimentais: Jâmes não substitui serviços de emergência, alarmes certificados ou proteção profissional.


## Acesso universal em múltiplos dispositivos

Consulte [docs/UNIVERSAL_PLATFORM_CORE.md](docs/UNIVERSAL_PLATFORM_CORE.md) para a arquitetura multiplataforma, o estado confirmado e as etapas necessárias para identidade e sincronização seguras entre dispositivos.

## Segurança residencial e automação

Consulte [docs/JAMES_HOME_SECURITY.md](docs/JAMES_HOME_SECURITY.md) para a arquitetura de segurança residencial, inventário autenticado, fila de comandos com aprovação e limites das integrações físicas.

## Publicação e credenciais

Consulte [docs/DEPLOYMENT_CREDENTIALS.md](docs/DEPLOYMENT_CREDENTIALS.md) para os identificadores fixos do Worker/D1 e o procedimento permanente de reutilização do segredo `CLOUDFLARE_API_TOKEN`. O token é cadastrado uma vez no GitHub Actions e não deve ser recriado a cada publicação.
