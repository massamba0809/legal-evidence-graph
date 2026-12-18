import { CheckCircle2, Info } from 'lucide-react'
import { create } from 'zustand'

/** Notifications brèves (copie réussie…), annoncées aux lecteurs d'écran. */
interface ToastState {
  message: string | null
  tone: 'ok' | 'info'
  show: (message: string, tone?: 'ok' | 'info') => void
}

let timer: ReturnType<typeof setTimeout> | undefined

export const useToast = create<ToastState>()((set) => ({
  message: null,
  tone: 'ok',
  show: (message, tone = 'ok') => {
    clearTimeout(timer)
    set({ message, tone })
    timer = setTimeout(() => set({ message: null }), 3500)
  },
}))

export function Toaster() {
  const { message, tone } = useToast()
  return (
    <div data-toast aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-4 sm:bottom-8">
      {message && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-border bg-ink px-4 py-3 text-[0.95rem] text-bg shadow-lg">
          {tone === 'ok' ? <CheckCircle2 className="size-5 text-[#75e0a7]" aria-hidden /> : <Info className="size-5" aria-hidden />}
          {message}
        </div>
      )}
    </div>
  )
}
