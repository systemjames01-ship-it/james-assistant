import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("index.html");
const desktopJs = read("james-desktop.js");
const desktopCss = read("james-desktop.css");
const commandDeckCss = read("james-command-deck.css");
const mainJs = read("james.js");
const cityMonitorJs = read("james-city-monitor.js");
if (!html.includes('id="imagePreviewTray"') || !html.includes("CRIAR / EDITAR IMAGEM") || !mainJs.includes("function renderAttachmentPreviews") || !mainJs.includes("image-preview-remove") || !mainJs.includes("Analise as imagens e arquivos anexados")) throw new Error("O fluxo visual deve oferecer prévia, remoção e análise de imagens.");
const worldJs = read("james-world.js");
const worker = read("worker.js");
const sw = read("sw.js");
const manifest = JSON.parse(read("manifest.webmanifest"));
const androidManifest = read("android/app/src/main/AndroidManifest.xml");
const androidMain = read("android/app/src/main/java/com/james/assistant/MainActivity.kt");
const androidCamera = read("android/app/src/main/java/com/james/assistant/JamesCameraMonitorService.kt");
const androidSensors = read("android/app/src/main/java/com/james/assistant/JamesSensorMonitor.kt");
const wrangler = read("wrangler.toml");

if (!mainJs.includes(String.raw`/\b(mensagem|email|e-mail|sms|texto)\b/`) || !mainJs.includes(String.raw`/\b(para|ao|à|pro|pra)\b/`)) throw new Error("Expressões de destinatário/mensagem do compartilhamento genérico estão inválidas.");
if (!mainJs.includes("whatsappTestIntent") || !mainJs.includes("action=whatsapp-send") || !mainJs.includes("whatsappOwnerToken") || !mainJs.includes("recipientKeys") || !worker.includes("handleWhatsAppSend") || !worker.includes("JAMES_WHATSAPP_OWNER_TOKEN") || !worker.includes("WHATSAPP_ALLOWED_RECIPIENTS")) throw new Error("Integração autenticada do WhatsApp não está conectada ao Jâmes.");
if (!mainJs.includes("genericMessageIntent") || !mainJs.includes("navigator.share") || !mainJs.includes("Prepare somente o texto final da mensagem")) throw new Error("Composição e compartilhamento revisado de mensagens gerais não está conectado.");
if (!mainJs.includes("function reviewMessageDraft") || !mainJs.includes("messageReviewCancel") || !mainJs.includes("messageReviewEdit") || !mainJs.includes("messageReviewSend") || !mainJs.includes("https://falabr.cgu.gov.br/") || !mainJs.includes("COMUNICAÇÃO NÃO IDENTIFICADA")) throw new Error("Fluxo de revisão, edição e envio de mensagens não está conectado.");
if (!mainJs.includes("ibamaContactsIntent") || !mainJs.includes("environmentalReportIntent") || !mainJs.includes("openCommand") || !mainJs.includes("imageCreationIntent") || !html.includes("environment-contacts") || !html.includes("0800 061 8080") || !html.includes("falabr.cgu.gov.br") || !html.includes("contactsWindow") || !html.includes("openContactsWindow") || !mainJs.includes("contactsWindow?.showModal()") || !mainJs.includes("mentionsFirearm") || !mainJs.includes("callContactIntent")) throw new Error("Diretório IBAMA/BA ou comandos de denúncia ambiental ausentes.");
for (const [name, source] of [["james.js", mainJs], ["james-desktop.js", desktopJs], ["james-world.js", worldJs], ["james-city-monitor.js", cityMonitorJs]]) {
  new vm.Script(source, { filename: name });
}
if (!manifest.name?.includes("Jâmes") || manifest.display !== "standalone") {
  throw new Error("Manifesto PWA sem identidade Jâmes ou modo standalone.");
}
if (!html.includes('data-tab="core"') || !html.includes('data-tab="chat"') || !html.includes('data-tab="simulation"') || !html.includes('data-tab="control"') ||
    (html.match(/class="tab(?:\s|")/g) || []).length !== 4 ||
    !html.includes('id="settingsButton"') || !html.includes('id="control"') ||
    !html.includes('class="holo"') || !html.includes('class="arc-reactor arc-hologram"') ||
    !html.includes('class="orbital-dock"') || !html.includes('data-room-tool="search"') || !html.includes('data-room-tool="device"') ||
    !html.includes('data-room-tool="safety"') || !html.includes('data-room-tool="memory"') || !html.includes('data-room-tool="tasks"')) {
  throw new Error("A interface principal deve ter Núcleo e Comunicação, painel de controle e núcleo holográfico.");
}
const chatSection = html.slice(html.indexOf('<section id="chat"'), html.indexOf('<section id="control"'));
if (!chatSection.includes('id="form"') || !chatSection.includes('id="messages"') || !chatSection.includes('id="input"') ||
    (html.match(/id="form"/g) || []).length !== 1 || (html.match(/id="messages"/g) || []).length !== 1 ||
    (html.match(/id="input"/g) || []).length !== 1 || html.includes('id="power"') ||
    !mainJs.includes("function activateJamesTab") || !mainJs.includes('document.querySelectorAll(".tab[data-tab]")')) {
  throw new Error("A aba Comunicação deve conter o único chat funcional, sem botão de energia.");
}
if (!html.includes('james-city-monitor.css?v=1.0') || !html.includes('james-city-monitor.js?v=1.0') || html.includes('james-command-deck.css') || !html.includes('james-desktop.js?v=11.1') || !html.includes('james-world.js?v=11.0') || !html.includes('james.js?v=11.5') || !html.includes('james.css?v=10.7')) {
  throw new Error("As versões atuais dos módulos principais não estão referenciadas no HTML.");
}
for (const feature of ["function buildNeural", "function deviceLab", "navigator.geolocation", "navigator.bluetooth", "navigator.wakeLock", "getUserMedia", "deviceorientation"]) {
  if (!desktopJs.includes(feature)) throw new Error("Recurso do estúdio/laboratório ausente: " + feature);
}
if (!desktopJs.includes('data-open="safety"') || desktopJs.includes("appearance") || desktopCss.includes(".core-studio") || desktopCss.includes(".studio-tools")) {
  throw new Error("O editor estético não foi removido integralmente.");
}
if (!desktopCss.includes(".device-grid") || !desktopCss.includes(".device-card")) {
  throw new Error("O laboratório prático do dispositivo foi removido.");
}
if (!sw.includes('const CACHE="james-v124"') || !sw.includes("james-city-monitor.css?v=1.0") || !sw.includes("james-city-monitor.js?v=1.0") || !sw.includes("james-push.js?v=2.0") || !sw.includes("james.js?v=11.5") || !sw.includes("james-communication-cleanup.css?v=4.0") || !sw.includes("james.css?v=10.7") || sw.includes("james-command-deck.css") || !sw.includes("james-desktop.js?v=11.1") || !sw.includes("james-experience.css?v=1.0") || !sw.includes("james-holographic-lab-3d.css?v=1.0") || !sw.includes("james-holographic-lab-3d.js?v=1.0") || !sw.includes("james-rotating-hologram.css?v=4.0")) {
  throw new Error("Service worker não está usando o cache atual ou não inclui a experiência visual do Jâmes.");
}
for (const feature of ["android.permission.CAMERA", "android.permission.FOREGROUND_SERVICE_CAMERA", "android.permission.WAKE_LOCK", "android.permission.ACCESS_FINE_LOCATION", "android.permission.BLUETOOTH_CONNECT", 'android:name=".JamesCameraMonitorService"', 'android:name=".JamesCameraMonitorStopReceiver"']) {
  if (!androidManifest.includes(feature)) throw new Error("Permissão/serviço Android ausente: " + feature);
}
for (const feature of ["startCameraMonitor", "JamesSensorMonitor", "ATIVAR LEITURAS DOS SENSORES", "INICIAR MONITORAMENTO", "requestDeviceLocation", "showPairedBluetooth"]) {
  if (!androidMain.includes(feature)) throw new Error("Integração do laboratório Android ausente: " + feature);
}
if (!androidMain.includes("createDeviceTransferCode") || !androidMain.includes("promptDeviceTransferCode") || !androidMain.includes("action=device-transfer") || !androidMain.includes("private fun requestChat") || !androidMain.includes("RecognizerIntent.ACTION_RECOGNIZE_SPEECH") || !androidMain.includes("openEmergencyDialer") || !androidMain.includes("Intent.ACTION_DIAL") || !androidMain.includes("renderSafety") || !androidMain.includes("createReminderDialog") || !androidMain.includes("CRIAR LEMBRETE") || androidMain.includes("startLiveConversation") || androidMain.includes("JamesLiveAudioSession") || androidManifest.includes("RECORD_AUDIO")) throw new Error("O chat Android ainda não consome SSE ou contém captura de voz ao vivo não implementada.");
if (androidManifest.includes("BIND_ACCESSIBILITY_SERVICE") || androidManifest.includes("JamesAccessibilityService")) throw new Error("Serviço de acessibilidade não conectado permanece habilitado.");
if (!androidCamera.includes("PendingIntent.getBroadcast(this, 9302") || !androidCamera.includes("FOREGROUND_SERVICE_TYPE_CAMERA") || !androidCamera.includes("Parar câmera") ||
    !androidCamera.includes("lastMotionRatio") || !androidCamera.includes("PowerManager.PARTIAL_WAKE_LOCK") || !androidCamera.includes("8 * 60 * 60 * 1000L") || !androidSensors.includes("TYPE_GYROSCOPE")) {
  throw new Error("Monitoramento nativo ou leituras de sensores incompletos.");
}
if (!wrangler.includes('binding = "DB"') || !wrangler.includes('database_name = "james-memory"')) throw new Error("O binding D1 não está declarado no Wrangler.");
if (!cityMonitorJs.includes("MONITORAMENTO URBANO") || !cityMonitorJs.includes("ANALISAR COM JÂMES") || !cityMonitorJs.includes("REFRESH_MS=120000")) throw new Error("Mural de câmeras da cidade incompleto.");
if (!mainJs.includes("getSafetyLocation") || !mainJs.includes("navigator.geolocation")) throw new Error("Consulta de localização consentida ausente.");
if (!mainJs.includes("function removeConversation(id)") || !mainJs.includes("function clearConversations()") || !mainJs.includes("chatClearConversations") || !mainJs.includes("if(!chat.some(item=>String(item.text||\"\").trim()))")) throw new Error("Controles de exclusão do histórico de conversas não estão completos.");
if (!mainJs.includes("async function collectDeviceContext") || !mainJs.includes("deviceContext:await collectDeviceContext(t)") || !worker.includes("CONTEXTO ATUAL DO DISPOSITIVO") || !worker.includes("IMEI")) throw new Error("Relatório de telemetria do aparelho não está conectado ao chat com limites de acesso explícitos.");
if (!mainJs.includes("const reminderIntent") || !mainJs.includes('action=mission') || !worker.includes('return { ok: true, tool: step.tool, taskId: result.meta?.last_row_id ?? null, title, dueAt }')) throw new Error("Criação de lembretes por linguagem natural não está conectada ao executor de tarefas.");
if (!html.includes('id="safetyCenter"') || !html.includes('href="tel:190"') || !html.includes('href="tel:192"') || !html.includes('href="tel:193"')) throw new Error("Central de emergência ausente ou incompleta.");
if (html.includes("HOLOGRAPHIC MANUAL CONTROL") || html.includes("SECURE <b>YES</b>")) throw new Error("Controle estético ou indicador de segurança não comprovado permaneceu na interface.");
read("docs/PORTABLE_LAB.md");
read("docs/DAILY_COMPANION_AUDIT.md");
read("icons/james-icon.svg");
if (desktopJs.includes('className="james-chat-dock"') || desktopJs.includes("chatDock.append(roomChat)") || html.includes("james-command-deck.css") || !html.includes('id="chat" class="view"') || !html.includes('james-communication-cleanup.css?v=4.0')) throw new Error("O chat deve permanecer exclusivamente na aba Comunicação, sem dock no núcleo.");
if (!html.includes("james-communication-cleanup.css?v=4.0") || !read("james-communication-cleanup.css").includes("#chat #messages .msg{font-size:clamp(16px,1.35vw,18px)") || !read("james-communication-cleanup.css").includes("max-width:none!important")) throw new Error("Layout amplo e tipografia legível da Comunicação ausentes.");
console.log("Jâmes frontend check passed: orbital ARC core with a dedicated Communication chat tab, emergency support, device APIs, Android sensors/camera service, PWA cache and documentation.");

if (!read("index.html").includes('id="jamesPushEnable"') || !read("james-push.js").includes("push-subscribe") || !read("sw.js").includes('addEventListener("push"') || !read("worker.js").includes("sendPushNotification")) {
  throw new Error("A integração de notificações push não está completa no frontend/Worker.");
}
