package com.james.assistant

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Explicitly paired Home Assistant REST bridge.
 * The long-lived access token is encrypted with an Android Keystore AES-GCM key.
 * Only HTTPS endpoints are accepted; physical actions are issued only after UI confirmation.
 */
class JamesHomeAssistant(private val context: Context) {
    companion object {
        private const val PREFS = "james_home_assistant"
        private const val KEY_ALIAS = "james_home_assistant_token_v1"
        private const val TOKEN_KEY = "encrypted_token"
        private const val URL_KEY = "endpoint"
    }

    data class Entity(val id: String, val state: String, val name: String, val domain: String)

    fun isConfigured(): Boolean = endpoint().isNotBlank() && token().isNotBlank()

    fun configure(rawEndpoint: String, rawToken: String) {
        val normalized = validateEndpoint(rawEndpoint)
        require(rawToken.trim().length >= 20) { "Token de acesso inválido ou muito curto." }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val encrypted = cipher.doFinal(rawToken.trim().toByteArray(Charsets.UTF_8))
        val packed = cipher.iv + encrypted
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(URL_KEY, normalized)
            .putString(TOKEN_KEY, Base64.encodeToString(packed, Base64.NO_WRAP))
            .apply()
    }

    fun disconnect() {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
    }

    fun testConnection(): Boolean {
        val response = request("/api/")
        return response.optBoolean("message".takeIf { response.has(it) } ?: "message", false) ||
            response.optString("message").isNotBlank()
    }

    fun entities(): List<Entity> {
        val array = requestArray("/api/states")
        val result = mutableListOf<Entity>()
        for (i in 0 until array.length()) {
            val item = array.optJSONObject(i) ?: continue
            val id = item.optString("entity_id")
            val domain = id.substringBefore('.', "")
            if (domain !in setOf("light", "switch", "fan", "cover", "climate", "lock", "media_player")) continue
            val attrs = item.optJSONObject("attributes") ?: JSONObject()
            val name = attrs.optString("friendly_name").ifBlank { id }
            result.add(Entity(id, item.optString("state"), name, domain))
        }
        return result.sortedBy { it.name.lowercase() }
    }

    fun callService(entity: Entity, turnOn: Boolean) {
        val service = when (entity.domain) {
            "light", "switch", "fan" -> if (turnOn) "turn_on" else "turn_off"
            "cover" -> if (turnOn) "open_cover" else "close_cover"
            "lock" -> if (turnOn) "lock" else "unlock"
            "media_player" -> if (turnOn) "turn_on" else "turn_off"
            else -> throw IllegalArgumentException("Este tipo de dispositivo não aceita este comando.")
        }
        val payload = JSONObject().put("entity_id", entity.id)
        request("/api/services/" + entity.domain + "/" + service, "POST", payload)
    }

    private fun endpoint(): String = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getString(URL_KEY, "").orEmpty()

    private fun token(): String {
        val packed = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(TOKEN_KEY, null) ?: return ""
        val bytes = Base64.decode(packed, Base64.NO_WRAP)
        require(bytes.size > 12) { "Credencial local inválida. Configure novamente." }
        val iv = bytes.copyOfRange(0, 12)
        val encrypted = bytes.copyOfRange(12, bytes.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, iv))
        return String(cipher.doFinal(encrypted), Charsets.UTF_8)
    }

    private fun secretKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build())
        return generator.generateKey()
    }

    private fun validateEndpoint(raw: String): String {
        val uri = java.net.URI(raw.trim().trimEnd('/'))
        require(uri.scheme == "https" && !uri.host.isNullOrBlank() && uri.userInfo == null) {
            "Use o endereço HTTPS do Home Assistant, sem usuário ou senha na URL."
        }
        require(uri.query == null && uri.fragment == null) { "O endereço não pode conter parâmetros ou fragmentos." }
        return uri.toASCIIString()
    }

    private fun request(path: String, method: String = "GET", body: JSONObject? = null): JSONObject {
        val connection = (URL(endpoint() + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 10000
            readTimeout = 15000
            setRequestProperty("Authorization", "Bearer " + token())
            setRequestProperty("Accept", "application/json")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) throw IllegalStateException("Home Assistant respondeu HTTP $status.")
            return JSONObject(text)
        } finally { connection.disconnect() }
    }

    private fun requestArray(path: String): JSONArray {
        val connection = (URL(endpoint() + path).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10000
            readTimeout = 15000
            setRequestProperty("Authorization", "Bearer " + token())
            setRequestProperty("Accept", "application/json")
        }
        try {
            val status = connection.responseCode
            val text = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) throw IllegalStateException("Home Assistant respondeu HTTP $status.")
            return JSONArray(text)
        } finally { connection.disconnect() }
    }
}
