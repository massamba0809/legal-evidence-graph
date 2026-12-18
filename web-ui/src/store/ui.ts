import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { OFFLINE_BUILD } from '@/config/env'
import type { CharacterId } from '@/components/avatar/rig'
import type { Profile } from '@/lib/db'

export type Theme = 'light' | 'dark' | 'system'
export type TextSize = 'normal' | 'large' | 'xlarge'
export type MotionSetting = 'auto' | 'reduced'
export type PanelTab = 'graph' | 'evidence'

interface Settings {
  /** null tant que la personne n'a pas choisi : le mode simple s'applique alors. */
  profile: Profile | null
  theme: Theme
  textSize: TextSize
  motion: MotionSetting
  avatarVisible: boolean
  autoSend: boolean
  offline: boolean
  /** Apparence du guide animé. */
  character: CharacterId
}

interface UiState extends Settings {
  historyOpen: boolean
  panelOpen: boolean
  panelTab: PanelTab
  settingsOpen: boolean
  /** Message dont le graphe et les preuves sont affichés dans le panneau droit. */
  focusedMessageId: string | null
  update: (patch: Partial<Settings>) => void
  setHistoryOpen: (open: boolean) => void
  setPanelOpen: (open: boolean) => void
  setPanelTab: (tab: PanelTab) => void
  setSettingsOpen: (open: boolean) => void
  focusMessage: (id: string | null) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      profile: null,
      theme: 'light',
      textSize: 'normal',
      motion: 'auto',
      avatarVisible: true,
      autoSend: false,
      offline: OFFLINE_BUILD,
      character: 'awa',
      historyOpen: false,
      panelOpen: false,
      panelTab: 'graph',
      settingsOpen: false,
      focusedMessageId: null,
      update: (patch) => set(patch),
      setHistoryOpen: (historyOpen) => set({ historyOpen }),
      setPanelOpen: (panelOpen) => set({ panelOpen }),
      setPanelTab: (panelTab) => set({ panelTab }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      focusMessage: (focusedMessageId) => set({ focusedMessageId }),
    }),
    {
      name: 'leg-reglages-v1',
      partialize: ({ profile, theme, textSize, motion, avatarVisible, autoSend, offline, character }) => ({
        profile,
        theme,
        textSize,
        motion,
        avatarVisible,
        autoSend,
        offline,
        character,
      }),
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<Settings>) }
        // Une version compilée hors ligne reste hors ligne.
        if (OFFLINE_BUILD) merged.offline = true
        merged.character = 'awa' // seul personnage retenu
        return merged
      },
    },
  ),
)

export const isExpert = (profile: Profile | null) => profile === 'agent'
