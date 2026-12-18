import { useCallback, useEffect, useRef, useState } from 'react'
import { fr } from '@/i18n/fr'
import { getSpeechRecognition, type SpeechRecognitionLike } from '@/lib/speech'

export type DictationStatus = 'idle' | 'listening' | 'unsupported' | 'error'

export interface Dictation {
  supported: boolean
  status: DictationStatus
  transcript: string
  /** Niveau sonore 0..1 (AnalyserNode), pour faire pulser les anneaux du micro. */
  level: number
  message: string | null
  start: () => void
  stop: () => void
  toggle: () => void
}

/**
 * Saisie vocale en français (Web Speech API, fr-FR) avec niveau sonore en direct.
 * `onFinal` reçoit la transcription quand l'écoute se termine (pour relecture ou envoi automatique).
 */
export function useDictation(onTranscript: (text: string) => void, onFinal: (text: string) => void): Dictation {
  const Recognition = getSpeechRecognition()
  const supported = Recognition !== null
  const [status, setStatus] = useState<DictationStatus>(supported ? 'idle' : 'unsupported')
  const [transcript, setTranscript] = useState('')
  const [level, setLevel] = useState(0)
  const [message, setMessage] = useState<string | null>(supported ? null : fr.mic.unsupported)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const audio = useRef<{ ctx: AudioContext; stream: MediaStream; raf: number } | null>(null)
  const finalText = useRef('')
  const callbacks = useRef({ onTranscript, onFinal })
  callbacks.current = { onTranscript, onFinal }

  const stopAudio = useCallback(() => {
    const a = audio.current
    if (!a) return
    cancelAnimationFrame(a.raf)
    a.stream.getTracks().forEach((t) => t.stop())
    void a.ctx.close().catch(() => undefined)
    audio.current = null
    setLevel(0)
  }, [])

  const startAudio = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(analyser)
      const data = new Uint8Array(analyser.fftSize)
      const tick = () => {
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (const v of data) sum += ((v - 128) / 128) ** 2
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4))
        if (audio.current) audio.current.raf = requestAnimationFrame(tick)
      }
      audio.current = { ctx, stream, raf: requestAnimationFrame(tick) }
    } catch {
      // Le niveau sonore est un plus : la reconnaissance gère elle-même la permission et ses erreurs.
    }
  }, [])

  const stop = useCallback(() => {
    recognition.current?.stop()
  }, [])

  const start = useCallback(() => {
    if (!Recognition) {
      setStatus('unsupported')
      setMessage(fr.mic.unsupported)
      return
    }
    if (recognition.current) return
    const rec = new Recognition()
    rec.lang = 'fr-FR'
    rec.continuous = false
    rec.interimResults = true
    rec.maxAlternatives = 1
    finalText.current = ''
    rec.onstart = () => {
      setStatus('listening')
      setMessage(fr.mic.listening)
      void startAudio()
    }
    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (!res) continue
        if (res.isFinal) finalText.current += res[0].transcript
        else interim += res[0].transcript
      }
      const text = `${finalText.current}${interim}`.replace(/\s+/g, ' ').trim()
      setTranscript(text)
      callbacks.current.onTranscript(text)
    }
    rec.onerror = (e) => {
      const msg =
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? fr.mic.denied
          : e.error === 'no-speech'
            ? fr.mic.noSpeech
            : e.error === 'network'
              ? fr.mic.network
              : e.error === 'aborted'
                ? null
                : fr.mic.error
      if (msg) {
        setStatus('error')
        setMessage(msg)
      }
    }
    rec.onend = () => {
      recognition.current = null
      stopAudio()
      const text = finalText.current.replace(/\s+/g, ' ').trim()
      setStatus((s) => (s === 'error' ? 'error' : 'idle'))
      if (text) {
        setMessage(fr.mic.done)
        callbacks.current.onFinal(text)
      }
    }
    recognition.current = rec
    try {
      rec.start()
    } catch {
      recognition.current = null
      setStatus('error')
      setMessage(fr.mic.error)
    }
  }, [Recognition, startAudio, stopAudio])

  const toggle = useCallback(() => (recognition.current ? stop() : start()), [start, stop])

  useEffect(
    () => () => {
      recognition.current?.abort()
      stopAudio()
    },
    [stopAudio],
  )

  return { supported, status, transcript, level, message, start, stop, toggle }
}
