package com.codegres.bhasini

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat

/**
 * Continuous dictation with the phone's speech service, for the keyboard and the editor. The service
 * ends a session after every phrase, so it is restarted until [stop] or a few silent rounds. Main thread only.
 */
class Dictation(private val context: Context, private val listener: Listener) {
    interface Listener {
        fun onDictationState(listening: Boolean, error: Error?)
        fun onDictationText(text: String)
    }

    enum class Error { LANGUAGE, PERMISSION, OTHER }

    private val handler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var locale = ""
    private var quietRounds = 0

    val listening: Boolean get() = recognizer != null

    fun start(locale: String) {
        stop()
        if (!hasPermission(context)) return listener.onDictationState(false, Error.PERMISSION)
        this.locale = locale
        quietRounds = 0
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).also { it.setRecognitionListener(Events(it)) }
        listener.onDictationState(true, null)
        listen()
    }

    fun stop() {
        if (recognizer != null) finish(null)
    }

    private fun finish(error: Error?) {
        handler.removeCallbacksAndMessages(null)
        recognizer?.destroy()
        recognizer = null
        listener.onDictationState(false, error)
    }

    private fun listen() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        recognizer?.startListening(intent)
    }

    private fun listenAgain() {
        handler.postDelayed(::listen, 150)
    }

    private inner class Events(private val owner: SpeechRecognizer) : RecognitionListener {
        override fun onResults(results: Bundle?) {
            if (recognizer !== owner) return
            val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim()
            if (!text.isNullOrEmpty()) {
                quietRounds = 0
                listener.onDictationText(text)
            }
            listenAgain()
        }

        override fun onError(error: Int) {
            if (recognizer !== owner) return
            when (error) {
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT,
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY,
                -> if (++quietRounds < MAX_QUIET_ROUNDS) listenAgain() else finish(null)
                ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE -> finish(Error.LANGUAGE)
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> finish(Error.PERMISSION)
                else -> finish(Error.OTHER)
            }
        }

        override fun onReadyForSpeech(params: Bundle?) = Unit
        override fun onBeginningOfSpeech() = Unit
        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onPartialResults(partialResults: Bundle?) = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit
    }

    companion object {
        private const val MAX_QUIET_ROUNDS = 3

        // SpeechRecognizer.ERROR_LANGUAGE_*, added in API 31.
        private const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
        private const val ERROR_LANGUAGE_UNAVAILABLE = 13

        fun isAvailable(context: Context) = SpeechRecognizer.isRecognitionAvailable(context)

        fun hasPermission(context: Context) =
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }
}
