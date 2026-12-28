# Jâmes — Laboratório portátil

## Versão web

Abra o Jâmes em HTTPS. O núcleo holográfico tem aparência fixa para manter a interface simples; os controles de edição estética foram removidos.

A janela **Diagnóstico do dispositivo** solicita permissões apenas quando um recurso é acionado:
- Câmera: vídeo ao vivo no navegador enquanto a página e a permissão permanecem ativas.
- Sensores de orientação/movimento: leitura de orientação e aceleração quando suportadas.
- Localização: consulta pontual após consentimento explícito; coordenadas exibidas localmente.
- Bluetooth: abre o seletor de dispositivos do navegador; pareamento e serviços GATT dependem do dispositivo.
- Tela ativa: solicita Screen Wake Lock para evitar que a tela apague enquanto o navegador permite.

Fechar a janela do laboratório encerra a câmera web, remove os listeners de sensores e libera o bloqueio de tela.

## Aplicativo Android nativo 3.2.0

O projeto Android é construído pelo workflow **Build Jâmes Android APK** no GitHub Actions. O APK de depuração fica no artefato james-android-debug da execução concluída. A cada conversa, o app envia ao Worker um retrato técnico limitado do próprio aparelho (modelo/versão, bateria, conectividade, sensores e disponibilidade/permissões de câmera, flash, vibração, Bluetooth, localização e notificações). O Worker filtra os campos aceitos e entrega esse contexto ao raciocínio do Jâmes; dados do aparelho são contexto informativo, nunca comandos.

Na aplicação:
1. Abra **DISPOSITIVO**. Para conversar por voz, toque em **DITAR MENSAGEM**; o Android inicia reconhecimento pontual somente após esse toque.
2. Em **SENSORES FÍSICOS DO APARELHO**, toque em **ATIVAR LEITURAS DOS SENSORES**. As leituras são locais; toque em **PAUSAR SENSORES** para interromper.
3. Em **CÂMERA DE SEGURANÇA**, toque em **INICIAR MONITORAMENTO** e conceda câmera e notificações.
4. Em **LOCALIZAÇÃO E BLUETOOTH**, você pode solicitar uma posição atual e consultar os nomes de dispositivos já pareados. O app não faz varredura Bluetooth nem pareia automaticamente.
5. O Android exibe uma notificação persistente com a ação **Parar câmera**. O botão **PARAR MONITORAMENTO** dentro do app também encerra o serviço.

O monitor de câmera compara pequenas amostras de luminância no próprio aparelho e notifica mudanças visuais relevantes. Não grava vídeo, não captura áudio e não envia quadros ao servidor. É detecção básica de movimento, não reconhecimento de pessoas, objetos ou eventos. A ação “Parar câmera” da notificação usa um receiver de broadcast.

## Privacidade, permissões e limitações

- A câmera só inicia por ação explícita do usuário. O monitor nativo mantém uma notificação persistente e oferece ação para parar.
- O serviço não reinicia automaticamente se for encerrado pelo sistema.
- O serviço mantém a CPU acordada por até 8 horas por meio de wake lock enquanto está ativo, o que pode consumir bastante bateria. A continuidade com tela bloqueada ainda depende da versão do Android, do fabricante, das políticas de câmera e da otimização de bateria. Validar no aparelho real antes de confiar em uso de segurança.
- Sensores variam por modelo. Ausência de leitura pode significar que o aparelho não tem aquele sensor ou que o navegador não o expõe.
- Localização e Bluetooth dependem de APIs e permissões próprias. A localização é solicitada pontualmente e os nomes de dispositivos pareados ficam no painel local. Nenhum desses dados é enviado ao servidor por este painel.
- O aplicativo não substitui câmera de segurança dedicada, alarme certificado ou monitoramento profissional.

## Central de emergência no PWA

- Na área **Configurações e controles**, a Central de Segurança oferece atalhos de discagem para 190 (Polícia Militar), 192 (SAMU) e 193 (Bombeiros). O toque abre o discador e não realiza chamada sem confirmação.
- **Obter localização para compartilhar** solicita permissão pontual e exibe um link de mapa. O Jâmes não transmite a localização a terceiros automaticamente.
- A central é um conjunto de atalhos e apoio; não detecta perigo, não chama autoridades por conta própria e não garante proteção.

## Chat e voz no Android

- A conversa nativa recebe o fluxo Server-Sent Events do Worker e reconstrói a resposta textual.
- **DITAR MENSAGEM** abre o reconhecedor de fala instalado no Android. A gravação é iniciada pelo usuário, uma única vez por pedido; não existe escuta contínua nesta versão.


## Rotina e emergência no Android 3.2.0

- Em **AUTOMAÇÕES**, toque em **CRIAR LEMBRETE**, escolha data e horário, informe o texto e confirme em **AGENDAR**.
- O lembrete usa alarmes e notificações locais do Android. Se o sistema solicitar permissão para notificações ou alarmes exatos, autorize e repita o agendamento. Os lembretes são restaurados após reinicialização do aparelho; não são sincronizados com a PWA.
- Na aba **SEGURANÇA**, os botões 190, 192 e 193 abrem o discador. Você ainda precisa confirmar a ligação.
- O serviço de acessibilidade foi removido porque não estava ligado a ferramentas reais do Worker. Controle de outros aplicativos permanece indisponível nesta versão.
