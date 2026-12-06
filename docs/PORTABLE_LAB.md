# Jâmes — Laboratório portátil

## Versão web

Abra o Jâmes em HTTPS e use o botão **Estúdio visual** para editar o núcleo. A prévia usa a mesma estrutura holográfica e o mesmo conjunto de estilos da tela principal. As mudanças são aplicadas enquanto você move os controles; **Salvar configuração** grava o resultado neste navegador.

A janela **Laboratório do dispositivo** solicita permissões apenas quando um recurso é acionado:
- Câmera: vídeo ao vivo no navegador enquanto a página e a permissão permanecem ativas.
- Sensores de orientação/movimento: leitura de orientação e aceleração quando suportadas.
- Localização: consulta pontual após consentimento explícito; coordenadas exibidas localmente.
- Bluetooth: abre o seletor de dispositivos do navegador; pareamento e serviços GATT dependem do dispositivo.
- Tela ativa: solicita Screen Wake Lock para evitar que a tela apague enquanto o navegador permite.

Fechar a janela do laboratório encerra a câmera web, remove os listeners de sensores e libera o bloqueio de tela.

## Aplicativo Android nativo 3.1.3

O projeto Android é construído pelo workflow **Build Jâmes APK** no GitHub Actions. O APK de depuração fica no artefato james-apk da execução concluída.

Na aplicação:
1. Abra **DISPOSITIVO**.
2. Em **SENSORES FÍSICOS DO APARELHO**, toque em **ATIVAR LEITURAS DOS SENSORES**. As leituras são locais; toque em **PAUSAR SENSORES** para interromper.
3. Em **CÂMERA DE SEGURANÇA**, toque em **INICIAR MONITORAMENTO** e conceda câmera e notificações.
4. Em **LOCALIZAÇÃO E BLUETOOTH**, você pode solicitar uma posição atual e consultar os nomes de dispositivos já pareados. O app não faz varredura Bluetooth nem pareia automaticamente.
5. O Android exibe uma notificação persistente com a ação **Parar câmera**. O botão **PARAR MONITORAMENTO** dentro do app também encerra o serviço.

O monitor de câmera compara pequenas amostras de luminância no próprio aparelho e notifica mudanças visuais relevantes. Não grava vídeo, não captura áudio e não envia quadros ao servidor. É detecção básica de movimento, não reconhecimento de pessoas, objetos ou eventos.

## Privacidade, permissões e limitações

- A câmera só inicia por ação explícita do usuário. O monitor nativo mantém uma notificação persistente e oferece ação para parar.
- O serviço não reinicia automaticamente se for encerrado pelo sistema.
- O serviço mantém a CPU acordada por até 8 horas por meio de wake lock enquanto está ativo, o que pode consumir bastante bateria. A continuidade com tela bloqueada ainda depende da versão do Android, do fabricante, das políticas de câmera e da otimização de bateria. Validar no aparelho real antes de confiar em uso de segurança.
- Sensores variam por modelo. Ausência de leitura pode significar que o aparelho não tem aquele sensor ou que o navegador não o expõe.
- Localização e Bluetooth dependem de APIs e permissões próprias. A localização é solicitada pontualmente e os nomes de dispositivos pareados ficam no painel local. Nenhum desses dados é enviado ao servidor por este painel.
- O aplicativo não substitui câmera de segurança dedicada, alarme certificado ou monitoramento profissional.
