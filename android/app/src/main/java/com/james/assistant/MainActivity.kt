package com.james.assistant

import android.Manifest
import android.bluetooth.BluetoothManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Handler
import android.os.Looper
import android.app.AlarmManager
import android.app.AlertDialog
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.graphics.drawable.GradientDrawable
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognizerIntent
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.Executors

class MainActivity : android.app.Activity() {
    companion object {
        private const val WORKER_URL = "https://james-ai.systemjames01.workers.dev"
        private const val APP_ORIGIN = "https://systemjames01-ship-it.github.io"
        private const val REQ_CAMERA = 4104
        private const val REQ_FILE = 4105
        private const val REQ_NOTIFICATIONS = 4102
        private const val REQ_CAMERA_MONITOR = 4110
        private const val REQ_BLUETOOTH_CONNECT = 4111
        private const val REQ_DEVICE_LOCATION = 4112
        private const val REQ_SPEECH_INPUT = 4113
        private const val REQ_EXPORT_TEXT = 4108
        private const val COLOR_BG = 0xFF050A12.toInt()
        private const val COLOR_PANEL = 0xFF0B1A29.toInt()
        private const val COLOR_CYAN = 0xFF68E4F2.toInt()
        private const val COLOR_TEXT = 0xFFEAF5FB.toInt()
        private const val COLOR_MUTED = 0xFF8299AD.toInt()
        private const val COLOR_GREEN = 0xFF71E2B1.toInt()
        private const val COLOR_RED = 0xFFFF7D86.toInt()
    }

    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var root: LinearLayout
    private lateinit var content: FrameLayoutCompat
    private lateinit var statusText: TextView
    private lateinit var navButtons: MutableMap<String, Button>
    private lateinit var sessionId: String
    private lateinit var chatMessages: LinearLayout
    private lateinit var chatScroll: ScrollView
    private lateinit var prompt: EditText
    private lateinit var attachmentStatus: TextView
    private val pendingAttachments = mutableListOf<JSONObject>()
    private var pendingExportText: String? = null
    private var pendingExportPdf = false
    private var currentPage = "overview"
    private var sending = false
    private var backendSummary = "Verificando o núcleo..."
    private var orbView: JamesHologramView? = null
    private var deviceSensorMonitor: JamesSensorMonitor? = null
    private var sensorReadout: TextView? = null
    private var locationReadout: TextView? = null
    private var bluetoothReadout: TextView? = null
    private var locationListener: LocationListener? = null
    private val locationTimeout = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = COLOR_BG
        window.navigationBarColor = COLOR_BG
        window.decorView.systemUiVisibility = 0
        sessionId = getSharedPreferences("james_core", MODE_PRIVATE)
            .getString("session_id", null) ?: UUID.randomUUID().toString().also {
                getSharedPreferences("james_core", MODE_PRIVATE).edit().putString("session_id", it).apply()
            }
        createNotificationChannel()
        buildShell()
        showPage("overview")
        refreshBackendStatus()
    }

    private fun buildShell() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(12), dp(16), dp(16))
            setBackgroundColor(COLOR_BG)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val brand = TextView(this).apply {
            text = "JÂMES"
            textSize = 22f
            setTextColor(COLOR_CYAN)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            letterSpacing = 0.18f
        }
        header.addView(brand, LinearLayout.LayoutParams(0, dp(42), 1f))
        statusText = TextView(this).apply {
            text = "VERIFICANDO"
            textSize = 9f
            setTextColor(COLOR_MUTED)
            typeface = Typeface.MONOSPACE
            gravity = Gravity.CENTER_VERTICAL or Gravity.END
        }
        header.addView(statusText)
        root.addView(header)

        val subtitle = TextView(this).apply {
            text = "CENTRAL DE INTELIGÊNCIA PESSOAL  //  CRIADO POR JAMERSON RAMOS"
            textSize = 8f
            setTextColor(COLOR_MUTED)
            letterSpacing = 0.06f
            setPadding(0, 0, 0, dp(12))
        }
        root.addView(subtitle)

        val navScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
        }
        val nav = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        navButtons = mutableMapOf()
        val pages = listOf(
            "overview" to "CABEÇA",
            "control" to "CONTROLE",
            "intelligence" to "CHAT",
            "perception" to "PERCEPÇÃO",
            "automation" to "AUTOMAÇÕES",
            "home" to "CASA",
            "memory" to "MEMÓRIA",
            "device" to "DISPOSITIVO",
            "safety" to "SEGURANÇA"
        )
        pages.forEach { (key, label) ->
            val button = makeButton(label, secondary = true).apply {
                textSize = 9f
                setOnClickListener { showPage(key) }
            }
            navButtons[key] = button
            nav.addView(button, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(38)).apply {
                rightMargin = dp(6)
            })
        }
        navScroll.addView(nav)
        root.addView(navScroll)

        val divider = View(this).apply { setBackgroundColor(0xFF183044.toInt()) }
        root.addView(divider, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)).apply {
            topMargin = dp(8)
            bottomMargin = dp(12)
        })

        content = FrameLayoutCompat(this)
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
    }

    private fun showPage(page: String) {
        currentPage = page
        navButtons.forEach { (key, button) ->
            val selected = key == page
            button.setBackground(background(if (selected) 0xFF16445A.toInt() else COLOR_PANEL, if (selected) COLOR_CYAN else 0xFF244257.toInt()))
            button.setTextColor(if (selected) COLOR_TEXT else COLOR_MUTED)
        }
        content.removeAllViews()
        when (page) {
            "overview" -> renderOverview()
            "control" -> renderControlCenter()
            "intelligence" -> renderIntelligence()
            "perception" -> renderPerception()
            "automation" -> renderTasks()
            "home" -> renderHomeAutomation()
            "memory" -> renderMemories()
            "device" -> renderDevice()
            "safety" -> renderSafety()
            else -> renderOverview()
        }
    }

    private fun renderOverview() {
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(8), dp(12), dp(12))
        }
        val heading = TextView(this).apply {
            text = "JÂMES"
            textSize = 13f
            letterSpacing = 0.34f
            gravity = Gravity.CENTER
            setTextColor(COLOR_CYAN)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
        }
        page.addView(heading, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(34)))
        val orb = JamesHologramView(this)
        orbView = orb
        page.addView(orb, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val subtitle = TextView(this).apply {
            text = "NÚCLEO HOLOGRÁFICO  //  INTERFACE JÂMES"
            textSize = 10f
            letterSpacing = 0.18f
            gravity = Gravity.CENTER
            setTextColor(COLOR_MUTED)
        }
        page.addView(subtitle, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(28)))
        val state = TextView(this).apply {
            text = backendSummary
            textSize = 10f
            gravity = Gravity.CENTER
            setTextColor(COLOR_GREEN)
            maxLines = 2
        }
        page.addView(state, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(38)))
        page.addView(makeButton("DITAR MENSAGEM", true) { startVoiceInput() }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)).apply { topMargin = dp(8); bottomMargin = dp(6) })
        page.addView(makeButton("ANEXAR IMAGEM OU PDF", true) { openFilePicker() }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)).apply { bottomMargin = dp(6) })
        val controls = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        controls.addView(makeButton("CONVERSAR POR TEXTO", true) { showPage("intelligence") },
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)))
        page.addView(controls)
        val modules = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        listOf("PERCEPÇÃO" to "perception", "AÇÕES" to "automation", "MEMÓRIA" to "memory", "APARELHO" to "device", "SEGURANÇA" to "safety").forEach { (label, target) ->
            val b = makeButton(label, true).apply { textSize = 8f; setOnClickListener { showPage(target) } }
            modules.addView(b, LinearLayout.LayoutParams(0, dp(38), 1f).apply { leftMargin = dp(2); rightMargin = dp(2) })
        }
        page.addView(modules, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(42)).apply { topMargin = dp(8) })
        content.addView(page)
    }

    private fun renderSafety() {
        val page = verticalPage()
        val emergency = card()
        addText(emergency, "CENTRAL DE SEGURANÇA", 13f, COLOR_CYAN, true)
        addText(emergency, "Atalhos de emergência. Cada botão abre o discador; a ligação só ocorre depois que você confirmar.", 10f, COLOR_MUTED, top = 8)
        addButton(emergency, "POLÍCIA MILITAR · 190") { openEmergencyDialer("190") }
        addButton(emergency, "SAMU · 192", secondary = true) { openEmergencyDialer("192") }
        addButton(emergency, "BOMBEIROS · 193", secondary = true) { openEmergencyDialer("193") }
        addButton(emergency, "CONSULTAR LOCALIZAÇÃO", secondary = true) { showPage("device") }
        page.addView(emergency)

        val limits = card()
        addText(limits, "LIMITES DO APOIO", 11f, COLOR_CYAN, true)
        addText(limits, "O Jâmes não detecta crimes nem ameaças, não chama autoridades automaticamente e não garante proteção física. O monitor de câmera é experimental: compara mudanças de luminosidade e pode falhar. Em risco imediato, procure um local seguro e acione diretamente os serviços de emergência.", 10f, COLOR_MUTED, top = 8)
        page.addView(limits)
        mountScrollable(page)
    }

    private fun openEmergencyDialer(number: String) {
        try {
            startActivity(Intent(Intent.ACTION_DIAL, android.net.Uri.parse("tel:" + number)))
        } catch (_: Exception) {
            setStatus("DISCAGEM INDISPONÍVEL NESTE APARELHO")
        }
    }

    private fun renderControlCenter() {
        val page = verticalPage()
        val core = card()
        addText(core, "CENTRAL DE CONTROLE", 13f, COLOR_CYAN, true)
        addText(core, backendSummary, 10f, COLOR_GREEN, top = 6)
        addButton(core, "DITAR MENSAGEM") { startVoiceInput() }
        addButton(core, "CAPTURAR IMAGEM", secondary = true) { openCamera() }
        addButton(core, "ABRIR CONVERSA DE TEXTO", secondary = true) { showPage("intelligence") }
        page.addView(core)

        val sensors = card()
        addText(sensors, "SENSORES E PERCEPÇÃO", 11f, COLOR_CYAN, true)
        addInfoLine(sensors, "Voz", "Ditado sob demanda")
        addInfoLine(sensors, "Visão", "Captura sob demanda")
        addInfoLine(sensors, "Câmera", if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) "Autorizada" else "Pendente")
        addButton(sensors, "CONFIGURAR PERMISSÕES", secondary = true) {
            try { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + packageName))) } catch (_: Exception) { }
        }
        page.addView(sensors)

        val systems = card()
        addText(systems, "MÓDULOS DO SISTEMA", 11f, COLOR_CYAN, true)
        addModule(systems, "CHAT E RACIOCÍNIO", "Conversa textual, contexto e ferramentas") { showPage("intelligence") }
        addModule(systems, "MEMÓRIA", "Memórias autorizadas") { showPage("memory") }
        addModule(systems, "AUTOMAÇÕES", "Consulta de tarefas e lembretes locais") { showPage("automation") }
        addModule(systems, "APARELHO", "Estado do dispositivo e sensores locais") { showPage("device") }
        addButton(systems, "VERIFICAR CONEXÃO DO NÚCLEO", secondary = true) { refreshBackendStatus() }
        page.addView(systems)
        mountScrollable(page)
    }

    private fun renderIntelligence() {
        val page = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val head = card()
        addText(head, "CONSOLE DO NÚCLEO", 11f, COLOR_CYAN, true)
        addText(head, "Uma conversa. Um contexto. Ferramentas quando necessárias.", 11f, COLOR_MUTED, top = 5)
        page.addView(head)

        chatScroll = ScrollView(this).apply {
            isFillViewport = true
            setBackground(background(0xFF020910.toInt(), 0xFF183044.toInt()))
        }
        chatMessages = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10), dp(10), dp(10), dp(10))
        }
        chatScroll.addView(chatMessages)
        page.addView(chatScroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val composer = card()
        prompt = EditText(this).apply {
            hint = "Jâmes, analise, planeje ou execute uma tarefa autorizada..."
            setHintTextColor(COLOR_MUTED)
            setTextColor(COLOR_TEXT)
            textSize = 14f
            minLines = 2
            maxLines = 5
            gravity = Gravity.TOP
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = background(0xFF020910.toInt(), 0xFF29485C.toInt())
            imeOptions = EditorInfo.IME_ACTION_SEND
        }
        composer.addView(prompt, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        actions.addView(makeButton("ENVIAR") { sendMessage() }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)))
        composer.addView(actions, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })
        page.addView(composer)
        content.addView(page)
        loadHistory()
    }

    private fun renderPerception() {
        val page = verticalPage()
        val intro = card()
        addText(intro, "PERCEPÇÃO MULTIMODAL", 11f, COLOR_CYAN, true)
        addText(intro, "A câmera só é ativada quando você pede. Você também pode selecionar imagens e PDFs para o núcleo analisar.", 12f, COLOR_MUTED, top = 7)
        addButton(intro, "CAPTURAR COM A CÂMERA") { openCamera() }
        addButton(intro, "SELECIONAR IMAGEM OU PDF", secondary = true) { openFilePicker() }
        attachmentStatus = addText(intro, if (pendingAttachments.isEmpty()) "Nenhum anexo selecionado." else "ANEXOS: " + pendingAttachments.joinToString(", ") { it.optString("name") }, 10f, COLOR_MUTED, top = 10)
        addButton(intro, "ENVIAR PARA ANÁLISE") {
            if (pendingAttachments.isEmpty()) {
                setStatus("Selecione ou capture um arquivo primeiro.")
            } else {
                showPage("intelligence")
                prompt.setText("Analise os anexos e explique o que encontrou.")
                sendMessage()
            }
        }
        page.addView(intro)

        val note = card()
        addText(note, "LIMITES ATUAIS", 10f, COLOR_CYAN, true)
        addText(note, "A versão atual envia capturas e arquivos para análise. Ainda não existe vídeo contínuo, reconhecimento visual em segundo plano ou monitoramento permanente.", 11f, COLOR_MUTED, top = 7)
        page.addView(note)
        mountScrollable(page)
    }

    private fun renderTasks() {
        val page = verticalPage()
        val panel = card()
        addText(panel, "AUTOMAÇÕES E TAREFAS", 11f, COLOR_CYAN, true)
        addText(panel, "Tarefas registradas nesta sessão e lembretes locais que notificam neste aparelho.", 11f, COLOR_MUTED, top = 6)
        addButton(panel, "CRIAR LEMBRETE", secondary = true) { createReminderDialog() }
        addButton(panel, "ATIVAR ALERTAS DE PRAZOS", secondary = true) { enableTaskDeadlineNotifications(panel) }
        addButton(panel, "ATUALIZAR TAREFAS", secondary = true) { loadTasksInto(panel) }
        page.addView(panel)
        mountScrollable(page)
        loadTasksInto(panel)
    }

    private fun renderMemories() {
        val page = verticalPage()
        val panel = card()
        addText(panel, "MEMÓRIA AUTORIZADA", 11f, COLOR_CYAN, true)
        addText(panel, "Memórias salvas explicitamente nesta sessão do aplicativo. Não há sincronização de conta entre dispositivos.", 11f, COLOR_MUTED, top = 6)
        addButton(panel, "ATUALIZAR MEMÓRIAS", secondary = true) { loadMemoriesInto(panel) }
        addButton(panel, "GERAR CÓDIGO PARA OUTRO APARELHO", secondary = true) { createDeviceTransferCode() }
        addButton(panel, "CONECTAR USANDO CÓDIGO", secondary = true) { promptDeviceTransferCode() }
        page.addView(panel)
        mountScrollable(page)
        loadMemoriesInto(panel)
    }

    private fun renderHomeAutomation() {
        val page = verticalPage()
        val setup = card()
        addText(setup, "INTEGRAÇÃO RESIDENCIAL · HOME ASSISTANT", 12f, COLOR_CYAN, true)
        addText(setup, "Conecta o Jâmes a uma instância Home Assistant por HTTPS. O token fica cifrado no Android Keystore deste aparelho e não é enviado ao Worker.", 10f, COLOR_MUTED, top = 7)
        val bridge = JamesHomeAssistant(this)
        val endpoint = EditText(this).apply {
            hint = "https://casa.exemplo.com"
            setSingleLine(true)
            setTextColor(COLOR_TEXT)
            setHintTextColor(COLOR_MUTED)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setBackground(background(COLOR_PANEL, 0xFF29465A.toInt()))
        }
        setup.addView(endpoint, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)).apply { topMargin = dp(10) })
        val token = EditText(this).apply {
            hint = "Token de acesso de longa duração"
            setSingleLine(true)
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
            setTextColor(COLOR_TEXT)
            setHintTextColor(COLOR_MUTED)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setBackground(background(COLOR_PANEL, 0xFF29465A.toInt()))
        }
        setup.addView(token, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)).apply { topMargin = dp(8) })
        val state = addText(setup, if (bridge.isConfigured()) "Integração configurada neste aparelho." else "Ainda não conectado.", 10f, COLOR_MUTED, top = 8)
        val entitiesPanel = card()
        addText(entitiesPanel, "DISPOSITIVOS DESCOBERTOS", 11f, COLOR_CYAN, true)
        val rows = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        entitiesPanel.addView(rows)
        fun showEntities() {
            rows.removeAllViews()
            state.text = "Consultando dispositivos autorizados..."
            executor.execute {
                try {
                    val entities = bridge.entities()
                    runOnUiThread {
                        rows.removeAllViews()
                        if (entities.isEmpty()) addText(rows, "Nenhuma luz, interruptor, ventilador, cobertura, fechadura ou reprodutor compatível foi encontrado.", 10f, COLOR_MUTED, top = 8)
                        entities.forEach { entity ->
                            val currentOn = entity.state in setOf("on", "open", "unlocked", "playing")
                            val row = makeButton(entity.name + " · " + entity.id + " · " + entity.state.uppercase(), secondary = true) {
                                val action = when (entity.domain) {
                                    "cover" -> if (entity.state == "open") "FECHAR" else "ABRIR"
                                    "lock" -> if (entity.state == "locked") "DESTRANCAR" else "TRANCAR"
                                    else -> if (currentOn) "DESLIGAR" else "LIGAR"
                                }
                                AlertDialog.Builder(this)
                                    .setTitle("CONFIRMAR COMANDO")
                                    .setMessage(action + " " + entity.name + "? O comando será enviado ao Home Assistant.")
                                    .setPositiveButton("CONFIRMAR") { _, _ ->
                                        executor.execute {
                                            try {
                                                val targetOn = if (entity.domain == "lock") entity.state != "locked" else !currentOn
                                                bridge.callService(entity, targetOn)
                                                runOnUiThread { Toast.makeText(this, "Comando enviado: " + entity.name, Toast.LENGTH_SHORT).show(); showEntities() }
                                            } catch (error: Exception) {
                                                runOnUiThread { Toast.makeText(this, "Falha no comando: " + (error.message ?: "erro"), Toast.LENGTH_LONG).show() }
                                            }
                                        }
                                    }
                                    .setNegativeButton("CANCELAR", null).show()
                            }
                            rows.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(6) })
                        }
                        state.text = entities.size.toString() + " dispositivo(s) compatível(is) encontrado(s)."
                    }
                } catch (error: Exception) {
                    runOnUiThread { state.text = "Falha na conexão: " + (error.message ?: "erro"); state.setTextColor(COLOR_RED) }
                }
            }
        }
        addButton(setup, "CONECTAR E SALVAR TOKEN") {
            val url = endpoint.text.toString().trim()
            val secret = token.text.toString().trim()
            if (url.isBlank() || secret.isBlank()) {
                Toast.makeText(this, "Informe o endereço HTTPS e o token.", Toast.LENGTH_LONG).show()
            } else {
                executor.execute {
                    try {
                        bridge.configure(url, secret)
                        bridge.testConnection()
                        runOnUiThread { token.text.clear(); state.text = "Conectado ao Home Assistant. Token cifrado localmente."; state.setTextColor(COLOR_GREEN); showEntities() }
                    } catch (error: Exception) {
                        bridge.disconnect()
                        runOnUiThread { state.text = "Falha na conexão: " + (error.message ?: "erro"); state.setTextColor(COLOR_RED) }
                    }
                }
            }
        }
        addButton(setup, "ATUALIZAR DISPOSITIVOS", secondary = true) { if (bridge.isConfigured()) showEntities() else state.text = "Configure primeiro o Home Assistant." }
        addButton(setup, "DESCONECTAR E APAGAR TOKEN", secondary = true) {
            AlertDialog.Builder(this).setTitle("DESCONECTAR CASA")
                .setMessage("Apagar o endereço e o token cifrado deste aparelho?")
                .setPositiveButton("APAGAR") { _, _ -> bridge.disconnect(); rows.removeAllViews(); state.text = "Integração desconectada e credencial local apagada."; state.setTextColor(COLOR_MUTED) }
                .setNegativeButton("CANCELAR", null).show()
        }
        page.addView(setup)
        page.addView(entitiesPanel)
        if (bridge.isConfigured()) showEntities()
        mountScrollable(page)
    }

    private fun renderDevice() {
        val page = verticalPage()
        val panel = card()
        addText(panel, "DIAGNÓSTICO DO APARELHO", 11f, COLOR_CYAN, true)
        val info = deviceInfo()
        addInfoLine(panel, "Plataforma", "Android")
        addInfoLine(panel, "Fabricante", Build.MANUFACTURER)
        addInfoLine(panel, "Modelo", Build.MODEL)
        addInfoLine(panel, "Versão", Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")")
        addInfoLine(panel, "Bateria", if (info.optInt("batteryPercent", -1) in 0..100) info.optInt("batteryPercent").toString() + "%" else "Indisponível")
        addInfoLine(panel, "Carregando", if (info.optBoolean("charging")) "Sim" else "Não")
        addInfoLine(panel, "Internet", if (info.optBoolean("networkConnected")) "Conectada" else "Sem validação")
        addButton(panel, "ATUALIZAR DIAGNÓSTICO", secondary = true) { showPage("device") }
        page.addView(panel)

        val sensors = card()
        addText(sensors, "SENSORES FÍSICOS DO APARELHO", 10f, COLOR_CYAN, true)
        addText(sensors, "Leituras locais de movimento, orientação, campo magnético, luz, proximidade e pressão, conforme o hardware disponível. Nenhuma leitura é enviada ao servidor.", 10f, COLOR_MUTED, top = 7)
        sensorReadout = addText(sensors, "Sensores desligados.", 10f, COLOR_TEXT, top = 9)
        addButton(sensors, "ATIVAR LEITURAS DOS SENSORES", secondary = true) {
            val monitor = deviceSensorMonitor ?: JamesSensorMonitor(this) { value ->
                runOnUiThread { sensorReadout?.text = value }
            }.also { deviceSensorMonitor = it }
            val count = monitor.start()
            sensorReadout?.text = if (count > 0) "Sensores ativos. Aguardando leituras…" else "Este aparelho não informou sensores compatíveis."
        }
        addButton(sensors, "PAUSAR SENSORES", secondary = true) {
            deviceSensorMonitor?.stop()
            sensorReadout?.text = "Sensores em pausa."
        }
        page.addView(sensors)

        val cameraMonitor = card()
        addText(cameraMonitor, "CÂMERA DE SEGURANÇA", 10f, COLOR_CYAN, true)
        addText(cameraMonitor, "Monitoramento iniciado por você, com notificação persistente e processamento local por até 8 horas com tela bloqueada, conforme o Android e o fabricante. Pode consumir bastante bateria. Imagens e áudio não são gravados nem enviados.", 10f, COLOR_MUTED, top = 7)
        addButton(cameraMonitor, "INICIAR MONITORAMENTO", secondary = true) { startCameraMonitor() }
        addButton(cameraMonitor, "PARAR MONITORAMENTO", secondary = true) { stopCameraMonitor() }
        page.addView(cameraMonitor)

        val connections = card()
        addText(connections, "LOCALIZAÇÃO E BLUETOOTH", 10f, COLOR_CYAN, true)
        addText(connections, "A localização é consultada apenas quando solicitada. O Bluetooth mostra somente dispositivos já pareados; não inicia varredura nem pareamento automático.", 10f, COLOR_MUTED, top = 7)
        locationReadout = addText(connections, "Localização não consultada.", 10f, COLOR_TEXT, top = 9)
        addButton(connections, "CONSULTAR LOCALIZAÇÃO", secondary = true) { requestDeviceLocation() }
        bluetoothReadout = addText(connections, "Dispositivos Bluetooth não consultados.", 10f, COLOR_TEXT, top = 9)
        addButton(connections, "VER DISPOSITIVOS PAREADOS", secondary = true) { requestPairedBluetooth() }
        page.addView(connections)

        val service = card()
        addText(service, "CONEXÃO COM O NÚCLEO", 10f, COLOR_CYAN, true)
        addText(service, backendSummary, 11f, COLOR_MUTED, top = 7)
        addText(service, "O painel informa apenas o estado retornado pelo Worker. Automação de aplicativos e controle remoto do Android ainda não estão conectados.", 10f, COLOR_MUTED, top = 8)
        addButton(service, "TESTAR CONEXÃO", secondary = true) { refreshBackendStatus() }
        page.addView(service)
        mountScrollable(page)
    }

    private fun requestPairedBluetooth() {
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), REQ_BLUETOOTH_CONNECT)
            return
        }
        showPairedBluetooth()
    }

    @Suppress("MissingPermission")
    private fun showPairedBluetooth() {
        try {
            val manager = getSystemService(BLUETOOTH_SERVICE) as BluetoothManager
            val adapter = manager.adapter
            if (adapter == null) {
                bluetoothReadout?.text = "Bluetooth não disponível neste aparelho."
                return
            }
            if (!adapter.isEnabled) {
                bluetoothReadout?.text = "Bluetooth está desligado. Ative-o nas configurações do aparelho."
                return
            }
            val names = adapter.bondedDevices.mapNotNull { it.name?.takeIf(String::isNotBlank) }.distinct().sorted()
            bluetoothReadout?.text = if (names.isEmpty()) "Nenhum dispositivo pareado encontrado." else names.joinToString("\n") { "• " + it }
        } catch (error: Exception) {
            bluetoothReadout?.text = "Não foi possível consultar Bluetooth: " + (error.message ?: "erro")
        }
    }

    private fun stopLocationRequest() {
        locationListener?.let { listener ->
            try { (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(listener) } catch (_: Exception) { }
        }
        locationListener = null
        locationTimeout.removeCallbacksAndMessages(null)
    }

    private fun requestDeviceLocation() {
        val granted = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), REQ_DEVICE_LOCATION)
            return
        }
        readDeviceLocation()
    }

    @Suppress("MissingPermission", "DEPRECATION")
    private fun readDeviceLocation() {
        val manager = getSystemService(LOCATION_SERVICE) as LocationManager
        val provider = when {
            manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
            manager.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
            else -> null
        }
        if (provider == null) {
            locationReadout?.text = "Serviço de localização desligado no Android."
            return
        }
        try {
            locationListener?.let { manager.removeUpdates(it) }
            locationTimeout.removeCallbacksAndMessages(null)
            locationReadout?.text = "Solicitando posição atual…"
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    manager.removeUpdates(this)
                    locationListener = null
                    locationTimeout.removeCallbacksAndMessages(null)
                    locationReadout?.text = "Latitude %.5f · Longitude %.5f · Precisão %.0f m".format(
                        Locale.US, location.latitude, location.longitude, location.accuracy
                    )
                }
                override fun onProviderEnabled(provider: String) = Unit
                override fun onProviderDisabled(provider: String) {
                    locationReadout?.text = "O provedor de localização foi desativado."
                }
                @Deprecated("Deprecated in Android API")
                override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) = Unit
            }
            locationListener = listener
            manager.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper())
            locationTimeout.postDelayed({
                locationListener?.let { manager.removeUpdates(it) }
                locationListener = null
                if (locationReadout?.text == "Solicitando posição atual…") locationReadout?.text = "Tempo esgotado. Verifique GPS, rede e permissões."
            }, 15000L)
        } catch (error: Exception) {
            locationReadout?.text = "Não foi possível consultar localização: " + (error.message ?: "erro")
        }
    }

    private fun startCameraMonitor() {
        val permissions = mutableListOf<String>()
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) permissions.add(Manifest.permission.CAMERA)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) permissions.add(Manifest.permission.POST_NOTIFICATIONS)
        if (permissions.isNotEmpty()) {
            requestPermissions(permissions.toTypedArray(), REQ_CAMERA_MONITOR)
            return
        }
        startCameraMonitorService()
    }

    private fun startCameraMonitorService() {
        try {
            val intent = Intent(this, JamesCameraMonitorService::class.java).setAction(JamesCameraMonitorService.ACTION_START)
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent) else startService(intent)
            setStatus("MONITORAMENTO SOLICITADO · NOTIFICAÇÃO DO SISTEMA")
        } catch (error: Exception) {
            setStatus("NÃO FOI POSSÍVEL INICIAR A CÂMERA: " + (error.message ?: "erro"))
        }
    }

    private fun stopCameraMonitor() {
        try {
            startService(Intent(this, JamesCameraMonitorService::class.java).setAction(JamesCameraMonitorService.ACTION_STOP))
            setStatus("MONITORAMENTO ENCERRADO")
        } catch (error: Exception) {
            setStatus("NÃO FOI POSSÍVEL ENCERRAR: " + (error.message ?: "erro"))
        }
    }

    private fun loadHistory() {
        val url = WORKER_URL + "/?action=history&sessionId=" + sessionId + "&limit=30"
        executor.execute {
            try {
                val result = request(url)
                val messages = result.optJSONArray("messages") ?: JSONArray()
                runOnUiThread {
                    chatMessages.removeAllViews()
                    for (i in 0 until messages.length()) {
                        val item = messages.optJSONObject(i) ?: continue
                        addChatMessage(item.optString("content"), item.optString("role") != "user")
                    }
                    if (messages.length() == 0) addChatMessage("Olá. Sou o Jâmes. O núcleo está pronto para receber sua solicitação.", true)
                }
            } catch (_: Exception) {
                runOnUiThread {
                    if (chatMessages.childCount == 0) addChatMessage("O histórico não está disponível. A conversa pode continuar normalmente.", true)
                }
            }
        }
    }

    private fun sendMessage() {
        if (sending) return
        val text = prompt.text?.toString()?.trim().orEmpty()
        if (text.isEmpty() && pendingAttachments.isEmpty()) return
        if (pendingAttachments.isEmpty() && handleLocalIconCommand(text)) {
            prompt.setText("")
            return
        }
        val outgoingAttachments = JSONArray()
        pendingAttachments.forEach { outgoingAttachments.put(it) }
        pendingAttachments.clear()
        if (::attachmentStatus.isInitialized) attachmentStatus.text = "Nenhum anexo selecionado."
        addChatMessage(if (text.isEmpty()) "Analise os anexos enviados." else text, false)
        prompt.setText("")

        // Telemetria da bateria é local: não espera rede, Worker, D1 ou modelo de IA.
        val localReply = if (outgoingAttachments.length() == 0) localBatteryReply(text) else null
        if (localReply != null) {
            addChatMessage(localReply, true)
            setStatus("TELEMETRIA CONFIRMADA, SENHOR")
            return
        }

        sending = true
        val payload = JSONObject()
            .put("message", if (text.isEmpty()) "Analise os anexos enviados." else text)
            .put("sessionId", sessionId)
            .put("mode", "assistant")
            .put("thinkingLevel", "high")
            .put("deviceContext", deviceContext())
            .put("attachments", outgoingAttachments)

        setStatus("UM INSTANTE, SENHOR. ABRINDO CANAL...")
        val replyBubble = addChatMessage("", true)
        val requestStartedAt = android.os.SystemClock.elapsedRealtime()
        executor.execute {
            val answer = StringBuilder()
            var firstChunk = true
            var firstTokenElapsed: Long? = null
            try {
                val reply = requestChat(payload) { piece ->
                    answer.append(piece)
                    runOnUiThread {
                        if (firstChunk) {
                            firstChunk = false
                            firstTokenElapsed = android.os.SystemClock.elapsedRealtime() - requestStartedAt
                            setStatus("PRIMEIRO TRECHO EM ${firstTokenElapsed}ms · ANALISANDO...")
                        }
                        replyBubble.text = answer.toString()
                        chatScroll.post { chatScroll.fullScroll(View.FOCUS_DOWN) }
                    }
                }
                if (reply.isBlank()) throw IOException("O núcleo não retornou uma resposta.")
                runOnUiThread {
                    replyBubble.text = reply
                    val totalElapsed = android.os.SystemClock.elapsedRealtime() - requestStartedAt
                    val firstElapsed = firstTokenElapsed?.let { "${it}ms" } ?: "indisponível"
                    setStatus("CONCLUÍDA · 1º TRECHO ${firstElapsed} · TOTAL ${totalElapsed}ms")
                }
            } catch (error: Exception) {
                runOnUiThread {
                    chatMessages.removeView(replyBubble)
                    addChatMessage("Não consegui concluir a solicitação. " + (error.message ?: "Falha de conexão."), true, true)
                    setStatus("LINK INDISPONÍVEL · RECUPERAÇÃO NECESSÁRIA")
                }
            } finally {
                runOnUiThread { sending = false }
            }
        }
    }

    // Comandos locais de aparência: executados no Android, sem enviar mensagem ao Worker.
    private fun handleLocalIconCommand(message: String): Boolean {
        val normalized = java.text.Normalizer.normalize(message.lowercase(Locale("pt", "BR")), java.text.Normalizer.Form.NFD)
            .replace("\\p{Mn}+".toRegex(), "")
        val asksIcon = Regex("\\b(icone|icon)\\b").containsMatchIn(normalized) &&
            Regex("\\b(mude|mudar|troque|trocar|altere|alterar|quero|deixe|coloque|volte|retorne|restaure)\\b").containsMatchIn(normalized)
        if (!asksIcon) return false
        val color = when {
            Regex("\\b(ciano|turquesa)\\b").containsMatchIn(normalized) -> "ciano"
            Regex("\\b(vermelho|vermelha|red)\\b").containsMatchIn(normalized) -> "vermelho"
            Regex("\\b(dourado|dourada|ouro)\\b").containsMatchIn(normalized) -> "dourado"
            Regex("\\b(azul|padrao|original)\\b").containsMatchIn(normalized) -> "azul"
            else -> null
        }
        if (color == null) {
            Toast.makeText(this, "Diga: azul, ciano, vermelho ou dourado.", Toast.LENGTH_LONG).show()
            return true
        }
        val aliases = linkedMapOf("azul" to "LauncherBlue", "ciano" to "LauncherCyan", "vermelho" to "LauncherRed", "dourado" to "LauncherGold")
        try {
            val target = aliases[color] ?: return false
            val pm = packageManager
            val targetComponent = android.content.ComponentName(this, "$packageName.$target")
            pm.setComponentEnabledSetting(targetComponent, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
            aliases.values.filter { it != target }.forEach { alias ->
                pm.setComponentEnabledSetting(android.content.ComponentName(this, "$packageName.$alias"), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
            }
            Toast.makeText(this, "Ícone do Jâmes alterado para $color.", Toast.LENGTH_LONG).show()
            setStatus("ÍCONE ALTERADO · ${color.uppercase(Locale("pt", "BR"))}")
        } catch (error: Exception) {
            Toast.makeText(this, "Não foi possível alterar o ícone: " + (error.message ?: "erro"), Toast.LENGTH_LONG).show()
        }
        return true
    }

    private fun localBatteryReply(message: String): String? {
        val normalized = java.text.Normalizer.normalize(message.lowercase(Locale("pt", "BR")), java.text.Normalizer.Form.NFD)
            .replace("\\p{Mn}+".toRegex(), "")
        val asksBattery = Regex("\\b(bateria|carga)\\b").containsMatchIn(normalized) &&
            Regex("\\b(qual|quanto|porcentagem|percentual|nivel|resta|estado|atual|agora)\\b").containsMatchIn(normalized)
        if (!asksBattery) return null
        val manager = getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val percent = manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        if (percent !in 0..100) return null
        val batteryIntent = registerReceiver(null, android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val state = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = state == BatteryManager.BATTERY_STATUS_CHARGING || state == BatteryManager.BATTERY_STATUS_FULL
        return "Senhor, a bateria deste aparelho está em ${percent}%." +
            if (charging) " O aparelho está conectado à energia." else " O aparelho não está carregando."
    }

    private fun loadTasksInto(panel: LinearLayout) {
        panel.removeViews(5, (panel.childCount - 5).coerceAtLeast(0))
        executor.execute {
            try {
                val result = request(WORKER_URL + "/?action=tasks&sessionId=" + sessionId)
                val tasks = result.optJSONArray("tasks") ?: JSONArray()
                runOnUiThread {
                    if (tasks.length() == 0) addText(panel, "Nenhuma tarefa registrada.", 11f, COLOR_MUTED, top = 10)
                    val alertsEnabled = getSharedPreferences("james_task_alerts", MODE_PRIVATE).getBoolean("enabled", false)
                    for (i in 0 until tasks.length()) {
                        val task = tasks.optJSONObject(i) ?: continue
                        val taskId = task.optInt("id", -1)
                        val title = task.optString("title")
                        val done = task.optString("status") == "completed"
                        val dueAt = task.optString("due_at").takeIf { it.isNotBlank() && it != "null" }
                        addInfoLine(panel, if (done) "✓ Concluída" else "Em aberto", title)
                        if (dueAt != null) addInfoLine(panel, "Prazo", dueAt)
                        if (alertsEnabled && taskId > 0 && !done && dueAt != null) scheduleTaskDeadlineReminder(taskId, title, dueAt)
                        else if (taskId > 0 && (done || dueAt == null)) cancelTaskDeadlineReminder(taskId)
                    }
                }
            } catch (error: Exception) {
                runOnUiThread { addText(panel, "Não foi possível consultar tarefas: " + (error.message ?: "erro"), 10f, COLOR_RED, top = 10) }
            }
        }
    }

    private fun createDeviceTransferCode() {
        executor.execute {
            try {
                val payload = JSONObject().put("operation", "create").put("sessionId", sessionId)
                val result = request(WORKER_URL + "/?action=device-transfer", "POST", payload)
                val code = result.optString("transferCode")
                runOnUiThread {
                    val clipboard = getSystemService(CLIPBOARD_SERVICE) as android.content.ClipboardManager
                    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Código de pareamento Jâmes", code))
                    AlertDialog.Builder(this)
                        .setTitle("CÓDIGO DE PAREAMENTO")
                        .setMessage(code + "\n\nCopiado para a área de transferência. Digite-o no outro aparelho em até 10 minutos. Uso único.")
                        .setPositiveButton("OK", null)
                        .show()
                }
            } catch (error: Exception) {
                runOnUiThread { Toast.makeText(this, "Falha ao gerar código: " + (error.message ?: "erro"), Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun promptDeviceTransferCode() {
        val input = EditText(this).apply {
            hint = "Cole o código recebido no outro aparelho"
            setSingleLine(true)
            setPadding(dp(14), dp(12), dp(14), dp(12))
        }
        AlertDialog.Builder(this)
            .setTitle("CONECTAR DISPOSITIVO")
            .setMessage("Este aparelho passará a usar a mesma conversa, memória e tarefas do outro dispositivo.")
            .setView(input)
            .setPositiveButton("CONECTAR") { _, _ ->
                val code = input.text.toString().trim()
                if (code.isBlank()) {
                    Toast.makeText(this, "Informe o código de pareamento.", Toast.LENGTH_LONG).show()
                    return@setPositiveButton
                }
                executor.execute {
                    try {
                        val payload = JSONObject().put("operation", "consume").put("transferCode", code)
                        val result = request(WORKER_URL + "/?action=device-transfer", "POST", payload)
                        val pairedSession = result.optString("sessionId")
                        if (pairedSession.isBlank()) throw IOException("O servidor não retornou uma sessão válida.")
                        sessionId = pairedSession
                        getSharedPreferences("james_core", MODE_PRIVATE).edit().putString("session_id", sessionId).apply()
                        runOnUiThread {
                            if (::chatMessages.isInitialized) loadHistory()
                            Toast.makeText(this, "Dispositivo conectado. Memórias e tarefas compartilhadas.", Toast.LENGTH_LONG).show()
                        }
                    } catch (error: Exception) {
                        runOnUiThread { Toast.makeText(this, "Falha no pareamento: " + (error.message ?: "erro"), Toast.LENGTH_LONG).show() }
                    }
                }
            }
            .setNegativeButton("CANCELAR", null)
            .show()
    }

    private fun loadMemoriesInto(panel: LinearLayout) {
        panel.removeViews(5, (panel.childCount - 5).coerceAtLeast(0))
        executor.execute {
            try {
                val result = request(WORKER_URL + "/?action=memories&sessionId=" + sessionId)
                val memories = result.optJSONArray("memories") ?: JSONArray()
                runOnUiThread {
                    if (memories.length() == 0) addText(panel, "Nenhuma memória foi guardada explicitamente nesta sessão.", 11f, COLOR_MUTED, top = 10)
                    for (i in 0 until memories.length()) {
                        val memory = memories.optJSONObject(i) ?: continue
                        addInfoLine(panel, memory.optString("key"), memory.optString("value"))
                    }
                }
            } catch (error: Exception) {
                runOnUiThread { addText(panel, "Memória indisponível: " + (error.message ?: "erro"), 10f, COLOR_RED, top = 10) }
            }
        }
    }

    private fun refreshBackendStatus() {
        executor.execute {
            try {
                val result = request(WORKER_URL)
                val online = result.optString("status") == "online"
                val ai = result.optBoolean("aiConfigured", false)
                val db = result.optBoolean("databaseConfigured", false)
                val summary = when {
                    !online -> "WORKER OFFLINE"
                    !ai -> "NÚCLEO ONLINE · SERVIÇO NÃO VALIDADO"
                    else -> "NÚCLEO ONLINE · MEMÓRIA " + if (db) "CONECTADA" else "INDISPONÍVEL"
                }
                runOnUiThread {
                    backendSummary = summary
                    statusText.text = if (ai && online) "NÚCLEO ONLINE" else "NÚCLEO PARCIAL"
                    statusText.setTextColor(if (ai && online) COLOR_GREEN else COLOR_RED)
                    if (currentPage == "overview" || currentPage == "device") showPage(currentPage)
                }
            } catch (error: Exception) {
                runOnUiThread {
                    backendSummary = "NÚCLEO OFFLINE · " + (error.message ?: "sem conexão")
                    statusText.text = "NÚCLEO OFFLINE"
                    statusText.setTextColor(COLOR_RED)
                    if (currentPage == "overview" || currentPage == "device") showPage(currentPage)
                }
            }
        }
    }

    private fun request(url: String, method: String = "GET", body: JSONObject? = null): JSONObject {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.requestMethod = method
        connection.connectTimeout = 20000
        connection.readTimeout = 30000
        connection.setRequestProperty("Accept", "application/json")
        connection.setRequestProperty("Origin", APP_ORIGIN)
        connection.setRequestProperty("User-Agent", "JamesAndroid/3.2.0")
        if (body != null) {
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        }
        val status = connection.responseCode
        val stream = if (status in 200..299) connection.inputStream else connection.errorStream
        val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
        connection.disconnect()
        val response = try { JSONObject(responseText) } catch (_: Exception) { JSONObject() }
        if (status !in 200..299) {
            throw IOException(response.optString("error").ifBlank { "O serviço respondeu HTTP " + status + "." })
        }
        return response
    }

    /** Consome o contrato SSE do Worker; o cliente nativo não deve decodificá-lo como JSON único. */
    private fun requestChat(body: JSONObject, onChunk: (String) -> Unit): String {
        val connection = URL(WORKER_URL + "/").openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.connectTimeout = 10000
        connection.readTimeout = 60000
        connection.setRequestProperty("Accept", "text/event-stream")
        connection.setRequestProperty("Origin", APP_ORIGIN)
        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
        connection.setRequestProperty("User-Agent", "JamesAndroid/3.3.0")
        try {
            connection.doOutput = true
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            if (status !in 200..299) {
                val responseText = connection.errorStream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                val packet = try { JSONObject(responseText) } catch (_: Exception) { JSONObject() }
                throw IOException(packet.optString("reply").ifBlank {
                    packet.optString("error").ifBlank { packet.optString("errorCode", "O Worker respondeu HTTP " + status + ".") }
                })
            }
            if (!connection.contentType.orEmpty().contains("text/event-stream", ignoreCase = true)) {
                throw IOException("O Worker não retornou o fluxo de conversa esperado.")
            }
            val answer = StringBuilder()
            connection.inputStream.bufferedReader(Charsets.UTF_8).useLines { lines ->
                lines.forEach { line ->
                    if (!line.startsWith("data:")) return@forEach
                    val data = line.substring(5).trim()
                    if (data.isBlank() || data == "[DONE]") return@forEach
                    val packet = try { JSONObject(data) } catch (_: Exception) { return@forEach }
                    val providerError = packet.optJSONObject("error")
                    if (providerError != null) throw IOException(providerError.optString("message", "O provedor recusou a solicitação."))
                    val parts = packet.optJSONArray("candidates")?.optJSONObject(0)
                        ?.optJSONObject("content")?.optJSONArray("parts") ?: return@forEach
                    for (index in 0 until parts.length()) {
                        val piece = parts.optJSONObject(index)?.optString("text").orEmpty()
                        if (piece.isNotEmpty()) {
                            answer.append(piece)
                            onChunk(piece)
                        }
                    }
                }
            }
            if (answer.isBlank()) throw IOException("O fluxo terminou sem uma resposta de texto.")
            return answer.toString()
        } finally {
            connection.disconnect()
        }
    }

    private fun deviceContext(): JSONObject {
        return JSONObject()
            .put("platform", "android")
            .put("timezone", TimeZone.getDefault().id)
            .put("localNow", OffsetDateTime.now().withNano(0).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME))
            .put("device", deviceInfo())
    }

    private fun deviceInfo(): JSONObject {
        val batteryManager = getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val batteryPercent = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val batteryIntent = registerReceiver(null, android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val batteryStatus = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = batteryStatus == BatteryManager.BATTERY_STATUS_CHARGING || batteryStatus == BatteryManager.BATTERY_STATUS_FULL
        val connectivity = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = connectivity.activeNetwork
        val capabilities = network?.let { connectivity.getNetworkCapabilities(it) }
        val connected = capabilities?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        val sensorManager = getSystemService(Context.SENSOR_SERVICE) as android.hardware.SensorManager
        val sensors = JSONArray()
        sensorManager.getSensorList(android.hardware.Sensor.TYPE_ALL)
            .distinctBy { it.type }.sortedBy { it.type }.take(24)
            .forEach { sensors.put(it.type.toString() + ":" + it.name.take(72)) }
        val cameraAvailable = packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)
        val flashAvailable = packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH)
        val bluetoothManager = getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        val bluetoothSupported = bluetoothManager?.adapter != null
        val bluetoothEnabled = try { bluetoothManager?.adapter?.isEnabled == true } catch (_: SecurityException) { false }
        val locationEnabled = try {
            (getSystemService(Context.LOCATION_SERVICE) as LocationManager).isLocationEnabled
        } catch (_: Exception) { false }
        val vibratorAvailable = if (Build.VERSION.SDK_INT >= 31) {
            getSystemService(android.os.VibratorManager::class.java)?.defaultVibrator?.hasVibrator() == true
        } else {
            @Suppress("DEPRECATION")
            (getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator)?.hasVibrator() == true
        }
        return JSONObject()
            .put("manufacturer", Build.MANUFACTURER)
            .put("model", Build.MODEL)
            .put("androidVersion", Build.VERSION.RELEASE)
            .put("apiLevel", Build.VERSION.SDK_INT)
            .put("batteryPercent", if (batteryPercent in 0..100) batteryPercent else JSONObject.NULL)
            .put("charging", charging)
            .put("networkConnected", connected)
            .put("cameraAvailable", cameraAvailable)
            .put("cameraPermissionGranted", checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
            .put("flashAvailable", flashAvailable)
            .put("vibratorAvailable", vibratorAvailable)
            .put("bluetoothSupported", bluetoothSupported)
            .put("bluetoothEnabled", bluetoothEnabled)
            .put("locationEnabled", locationEnabled)
            .put("locationPermissionGranted", checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)
            .put("notificationPermissionGranted", Build.VERSION.SDK_INT < 33 ||
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            .put("sensors", sensors)
    }

    private fun startVoiceInput() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Fale sua mensagem para o Jâmes")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        try {
            startActivityForResult(intent, REQ_SPEECH_INPUT)
        } catch (_: Exception) {
            setStatus("DITADO POR VOZ INDISPONÍVEL NESTE APARELHO")
            Toast.makeText(this, "O Android não encontrou um serviço de reconhecimento de voz.", Toast.LENGTH_LONG).show()
        }
    }

    private fun openCamera() {
        try {
            startActivityForResult(Intent("android.media.action.IMAGE_CAPTURE"), REQ_CAMERA)
        } catch (_: Exception) {
            setStatus("CÂMERA INDISPONÍVEL")
        }
    }

    private fun openFilePicker() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"))
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivityForResult(intent, REQ_FILE)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK) {
            if (requestCode == REQ_EXPORT_TEXT) { pendingExportText = null; pendingExportPdf = false }
            return
        }
        when (requestCode) {
            REQ_SPEECH_INPUT -> {
                val spoken = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim()
                if (!spoken.isNullOrBlank()) {
                    showPage("intelligence")
                    prompt.setText(spoken)
                    sendMessage()
                } else setStatus("NENHUMA MENSAGEM RECONHECIDA")
            }
            REQ_EXPORT_TEXT -> {
                val content = pendingExportText ?: return
                pendingExportText = null
                val uri = data?.data ?: return
                try {
                    val output = contentResolver.openOutputStream(uri) ?: throw IOException("Destino de arquivo indisponível.")
                    output.use {
                        if (pendingExportPdf) writeTextPdf(content, it)
                        else it.write(content.toByteArray(Charsets.UTF_8))
                    }
                    Toast.makeText(this, if (pendingExportPdf) "PDF criado." else "Arquivo TXT criado.", Toast.LENGTH_LONG).show()
                } catch (error: Exception) {
                    Toast.makeText(this, "Falha ao salvar o anexo: " + (error.message ?: "erro"), Toast.LENGTH_LONG).show()
                } finally {
                    pendingExportPdf = false
                }
            }
            REQ_CAMERA -> {
                val bitmap = data?.extras?.get("data") as? Bitmap ?: return
                val output = ByteArrayOutputStream()
                bitmap.compress(Bitmap.CompressFormat.JPEG, 85, output)
                addAttachment("captura-camera.jpg", "image/jpeg", output.toByteArray())
            }
            REQ_FILE -> {
                val uri = data?.data ?: return
                try {
                    val mime = contentResolver.getType(uri) ?: "application/octet-stream"
                    if (!(mime.startsWith("image/") || mime == "application/pdf")) {
                        setStatus("SELECIONE UMA IMAGEM OU PDF")
                        return
                    }
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
                    addAttachment(queryDisplayName(uri), mime, bytes)
                } catch (error: Exception) {
                    setStatus("NÃO FOI POSSÍVEL LER O ARQUIVO")
                }
            }
        }
    }

    private fun addAttachment(name: String, mime: String, bytes: ByteArray) {
        if (bytes.size > 8 * 1024 * 1024 || pendingAttachments.sumOf { encodedSize(it.optString("dataUrl")) } + bytes.size > 8 * 1024 * 1024) {
            setStatus("LIMITE TOTAL DE 8 MB POR ENVIO")
            return
        }
        if (pendingAttachments.size >= 5) {
            setStatus("MÁXIMO DE 5 ANEXOS")
            return
        }
        val dataUrl = "data:" + mime + ";base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
        pendingAttachments.add(JSONObject().put("name", name).put("dataUrl", dataUrl))
        val label = pendingAttachments.joinToString(", ") { it.optString("name") }
        if (::attachmentStatus.isInitialized) attachmentStatus.text = "ANEXOS: " + label
        setStatus("ANEXO PRONTO PARA ANÁLISE")
    }

    private fun encodedSize(dataUrl: String): Int {
        val comma = dataUrl.indexOf(',')
        if (comma < 0) return 0
        val encoded = dataUrl.length - comma - 1
        val padding = if (dataUrl.endsWith("==")) 2 else if (dataUrl.endsWith("=")) 1 else 0
        return (encoded * 3 / 4) - padding
    }

    private fun queryDisplayName(uri: android.net.Uri): String {
        val cursor = contentResolver.query(uri, null, null, null, null) ?: return "anexo"
        cursor.use {
            val index = it.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
            if (index >= 0 && it.moveToFirst()) return it.getString(index) ?: "anexo"
        }
        return "anexo"
    }

    private fun enableTaskDeadlineNotifications(panel: LinearLayout) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFICATIONS)
            Toast.makeText(this, "Autorize as notificações e toque novamente em ATIVAR ALERTAS DE PRAZOS.", Toast.LENGTH_LONG).show()
            return
        }
        val alarm = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= 31 && !alarm.canScheduleExactAlarms()) {
            startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, android.net.Uri.parse("package:" + packageName)))
            Toast.makeText(this, "Autorize alarmes no Android e toque novamente para ativar os alertas.", Toast.LENGTH_LONG).show()
            return
        }
        getSharedPreferences("james_task_alerts", MODE_PRIVATE).edit().putBoolean("enabled", true).apply()
        Toast.makeText(this, "Alertas de prazos ativados neste aparelho.", Toast.LENGTH_LONG).show()
        loadTasksInto(panel)
    }

    private fun scheduleTaskDeadlineReminder(taskId: Int, title: String, at: String) {
        val epochMillis = try { OffsetDateTime.parse(at).toInstant().toEpochMilli() } catch (_: Exception) { return }
        if (epochMillis <= System.currentTimeMillis()) return
        val id = 500_000_000 + taskId
        val storedValue = title + "|" + epochMillis
        val prefs = getSharedPreferences("james_reminders", MODE_PRIVATE)
        if (prefs.getString(id.toString(), null) == storedValue) return
        val intent = Intent(this, ReminderReceiver::class.java).putExtra("title", title).putExtra("id", id)
        val pending = PendingIntent.getBroadcast(this, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val alarm = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        try {
            if (Build.VERSION.SDK_INT >= 31 && !alarm.canScheduleExactAlarms()) {
                alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, epochMillis, pending)
            } else if (Build.VERSION.SDK_INT >= 23) {
                alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, epochMillis, pending)
            } else {
                alarm.setExact(AlarmManager.RTC_WAKEUP, epochMillis, pending)
            }
            prefs.edit().putString(id.toString(), storedValue).apply()
        } catch (_: Exception) { }
    }

    private fun cancelTaskDeadlineReminder(taskId: Int) {
        val id = 500_000_000 + taskId
        val intent = Intent(this, ReminderReceiver::class.java)
        val pending = PendingIntent.getBroadcast(this, id, intent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
        if (pending != null) {
            (getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
            pending.cancel()
        }
        getSharedPreferences("james_reminders", MODE_PRIVATE).edit().remove(id.toString()).apply()
    }

    private fun createReminderDialog() {
        val now = java.util.Calendar.getInstance()
        DatePickerDialog(this, { _, year, month, day ->
            TimePickerDialog(this, { _, hour, minute ->
                val titleInput = EditText(this).apply {
                    hint = "O que devo lembrar?"
                    setSingleLine(true)
                }
                AlertDialog.Builder(this)
                    .setTitle("Novo lembrete")
                    .setView(titleInput)
                    .setPositiveButton("AGENDAR") { _, _ ->
                        val at = java.time.LocalDateTime.of(year, month + 1, day, hour, minute)
                            .atZone(java.time.ZoneId.systemDefault())
                            .toOffsetDateTime()
                            .format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)
                        val (ok, message) = scheduleReminder(titleInput.text.toString().trim(), at)
                        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
                    }
                    .setNegativeButton("CANCELAR", null)
                    .show()
            }, now.get(java.util.Calendar.HOUR_OF_DAY), now.get(java.util.Calendar.MINUTE), true).show()
        }, now.get(java.util.Calendar.YEAR), now.get(java.util.Calendar.MONTH), now.get(java.util.Calendar.DAY_OF_MONTH)).show()
    }

    private fun scheduleReminder(title: String, at: String): Pair<Boolean, String> {
        if (title.isBlank()) return false to "O lembrete não tem título."
        val epochMillis = try { OffsetDateTime.parse(at).toInstant().toEpochMilli() } catch (_: Exception) { return false to "Data/hora inválida." }
        if (epochMillis <= System.currentTimeMillis() || epochMillis > System.currentTimeMillis() + 366L * 24 * 60 * 60 * 1000) {
            return false to "O horário precisa estar no futuro e dentro de um ano."
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFICATIONS)
            return false to "Permissão de notificações solicitada. Autorize e peça o lembrete novamente."
        }
        val alarm = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (Build.VERSION.SDK_INT >= 31 && !alarm.canScheduleExactAlarms()) {
            startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, android.net.Uri.parse("package:" + packageName)))
            return false to "O Android solicitou autorização para alarmes exatos. Autorize e peça o lembrete novamente."
        }
        val id = UUID.randomUUID().hashCode()
        val intent = Intent(this, ReminderReceiver::class.java).putExtra("title", title).putExtra("id", id)
        val pending = PendingIntent.getBroadcast(this, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return try {
            if (Build.VERSION.SDK_INT >= 23) alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, epochMillis, pending)
            else alarm.setExact(AlarmManager.RTC_WAKEUP, epochMillis, pending)
            getSharedPreferences("james_reminders", MODE_PRIVATE).edit().putString(id.toString(), title + "|" + epochMillis).apply()
            true to "Lembrete agendado no Android."
        } catch (_: Exception) {
            false to "O Android não permitiu agendar este lembrete."
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel("james_reminders", "Lembretes do Jâmes", NotificationManager.IMPORTANCE_HIGH)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun verticalPage(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, 0, 0, dp(12))
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
    }

    private fun mountScrollable(page: LinearLayout) {
        val scroller = ScrollView(this).apply {
            isFillViewport = true
            addView(page)
        }
        content.addView(scroller, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    private fun card(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(15), dp(16), dp(15))
            background = background(COLOR_PANEL, 0xFF1B3A50.toInt())
            val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            params.bottomMargin = dp(12)
            layoutParams = params
        }
    }

    private fun addText(parent: LinearLayout, text: String, size: Float, color: Int, bold: Boolean = false, top: Int = 0): TextView {
        val view = TextView(this).apply {
            this.text = text
            textSize = size
            setTextColor(color)
            if (bold) typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(0, dp(top), 0, dp(3))
            setLineSpacing(dp(2).toFloat(), 1f)
        }
        parent.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        return view
    }

    private fun addInfoLine(parent: LinearLayout, label: String, value: String) {
        val line = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(9), 0, dp(9))
        }
        addText(line, label.uppercase(Locale("pt", "BR")), 9f, COLOR_CYAN, true)
        addText(line, value, 11f, COLOR_TEXT, top = 3)
        parent.addView(line)
        val divider = View(this).apply { setBackgroundColor(0xFF1B3548.toInt()) }
        parent.addView(divider, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))
    }

    private fun addModule(parent: LinearLayout, title: String, detail: String, action: () -> Unit) {
        val button = makeButton(title + "  ›", true) { action() }
        button.gravity = Gravity.START or Gravity.CENTER_VERTICAL
        parent.addView(button, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)).apply { topMargin = dp(8) })
        addText(parent, detail, 10f, COLOR_MUTED, top = 2)
    }

    private fun addButton(parent: LinearLayout, label: String, secondary: Boolean = false, action: () -> Unit) {
        val button = makeButton(label, secondary, action)
        parent.addView(button, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)).apply { topMargin = dp(8) })
    }

    private fun makeButton(label: String, secondary: Boolean = false, action: (() -> Unit)? = null): Button {
        return Button(this).apply {
            text = label
            textSize = 10f
            isAllCaps = false
            setTextColor(if (secondary) COLOR_TEXT else 0xFF04121A.toInt())
            background = background(if (secondary) 0xFF13273A.toInt() else COLOR_CYAN, if (secondary) 0xFF29465A.toInt() else COLOR_CYAN)
            minimumHeight = dp(40)
            setPadding(dp(12), 0, dp(12), 0)
            if (action != null) setOnClickListener { action() }
        }
    }

    private fun background(fill: Int, stroke: Int): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(12).toFloat()
            setStroke(dp(1), stroke)
        }
    }

    private fun addChatMessage(text: String, fromJames: Boolean, isError: Boolean = false): TextView {
        val bubble = TextView(this).apply {
            this.text = text
            textSize = 13f
            setTextColor(if (isError) COLOR_RED else COLOR_TEXT)
            setPadding(dp(13), dp(11), dp(13), dp(11))
            background = background(if (fromJames) 0xFF0F2537.toInt() else 0xFF10415A.toInt(), if (isError) COLOR_RED else 0xFF23445A.toInt())
            setLineSpacing(dp(3).toFloat(), 1f)
        }
        val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        params.bottomMargin = dp(9)
        if (fromJames && !isError) {
            bubble.setOnLongClickListener {
                exportChatText(bubble.text?.toString().orEmpty())
                true
            }
        }
        chatMessages.addView(bubble, params)
        chatScroll.post { chatScroll.fullScroll(View.FOCUS_DOWN) }
        return bubble
    }

    private fun exportChatText(text: String) {
        if (text.isBlank()) return
        AlertDialog.Builder(this)
            .setTitle("CRIAR ANEXO")
            .setItems(arrayOf("Documento PDF", "Arquivo TXT")) { _, choice ->
                pendingExportText = text
                pendingExportPdf = choice == 0
                val pdf = pendingExportPdf
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (pdf) "application/pdf" else "text/plain"
                    putExtra(Intent.EXTRA_TITLE, if (pdf) "james-resposta.pdf" else "james-resposta.txt")
                }
                try { startActivityForResult(intent, REQ_EXPORT_TEXT) }
                catch (_: Exception) {
                    pendingExportText = null
                    pendingExportPdf = false
                    Toast.makeText(this, "Não foi possível criar o anexo.", Toast.LENGTH_LONG).show()
                }
            }
            .setNegativeButton("CANCELAR", null)
            .show()
    }

    private fun writeTextPdf(text: String, output: java.io.OutputStream) {
        val document = PdfDocument()
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK; textSize = 12f }
        val pageWidth = 595
        val pageHeight = 842
        val maxWidth = 511f
        val lines = mutableListOf<String>()
        text.split('\n').forEach { paragraph ->
            var current = ""
            paragraph.split(Regex("\\s+")).forEach { word ->
                val candidate = if (current.isEmpty()) word else current + " " + word
                if (current.isNotEmpty() && paint.measureText(candidate) > maxWidth) {
                    lines.add(current)
                    current = word
                } else current = candidate
            }
            lines.add(current)
            lines.add("")
        }
        var lineIndex = 0
        var pageNumber = 1
        do {
            val info = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
            val page = document.startPage(info)
            page.canvas.drawColor(Color.WHITE)
            var y = 52f
            while (lineIndex < lines.size && y < pageHeight - 42f) {
                page.canvas.drawText(lines[lineIndex].take(220), 42f, y, paint)
                y += 18f
                lineIndex++
            }
            document.finishPage(page)
            pageNumber++
        } while (lineIndex < lines.size)
        try { document.writeTo(output) } finally { document.close() }
    }

    private fun setStatus(message: String) {
        statusText.text = message.uppercase(Locale("pt", "BR")).take(42)
        statusText.setTextColor(if (message.contains("FALHA") || message.contains("NÃO") || message.contains("OFFLINE")) COLOR_RED else COLOR_GREEN)
        val mode = if (message.contains("RESPONDENDO")) 2 else 0
        orbView?.setMode(mode)
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_NOTIFICATIONS) {
            setStatus(if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) "NOTIFICAÇÕES AUTORIZADAS" else "NOTIFICAÇÕES NÃO AUTORIZADAS")
        } else if (requestCode == REQ_BLUETOOTH_CONNECT) {
            if (Build.VERSION.SDK_INT < 31 || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED) showPairedBluetooth()
            else bluetoothReadout?.text = "Permissão Bluetooth não concedida."
        } else if (requestCode == REQ_DEVICE_LOCATION) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) readDeviceLocation()
            else locationReadout?.text = "Permissão de localização não concedida."
        } else if (requestCode == REQ_CAMERA_MONITOR) {
            val cameraGranted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
            val notificationsGranted = Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            if (cameraGranted && notificationsGranted) startCameraMonitorService()
            else setStatus("MONITORAMENTO NÃO INICIADO · PERMISSÕES NECESSÁRIAS")
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (currentPage != "overview") showPage("overview") else super.onBackPressed()
    }

    override fun onStop() {
        stopLocationRequest()
        deviceSensorMonitor?.stop()
        super.onStop()
    }

    override fun onDestroy() {
        stopLocationRequest()
        executor.shutdownNow()
        super.onDestroy()
    }

    private class FrameLayoutCompat(context: Context) : android.widget.FrameLayout(context)
}
