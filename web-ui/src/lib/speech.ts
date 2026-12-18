/** Types minimaux de la Web Speech API (absents de certaines versions de lib.dom). */
export interface SpeechAlternative {
  transcript: string
}
export interface SpeechResult {
  isFinal: boolean
  0: SpeechAlternative
  length: number
}
export interface SpeechResultEvent extends Event {
  resultIndex: number
  results: { length: number; [index: number]: SpeechResult }
}
export interface SpeechErrorEvent extends Event {
  error: string
}
export interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: SpeechResultEvent) => void) | null
  onerror: ((e: SpeechErrorEvent) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}
type Ctor = new () => SpeechRecognitionLike

export function getSpeechRecognition(): Ctor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const isSpeechSupported = () => getSpeechRecognition() !== null
