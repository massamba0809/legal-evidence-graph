import { Label } from '@radix-ui/react-label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { OFFLINE_BUILD } from '@/config/env'
import { fr } from '@/i18n/fr'
import { useUi, type MotionSetting, type TextSize, type Theme } from '@/store/ui'

export function SettingsDialog() {
  const s = useUi()
  return (
    <Dialog open={s.settingsOpen} onOpenChange={s.setSettingsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fr.settings.title}</DialogTitle>
          <DialogDescription>{fr.settings.description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-5">
          <Field label={fr.profile.label}>
            <Segmented
              label={fr.profile.label}
              value={s.profile ?? 'citizen'}
              onChange={(profile) => s.update({ profile })}
              options={[
                { value: 'citizen', label: fr.profile.citizen },
                { value: 'agent', label: fr.profile.agent },
              ]}
            />
          </Field>
          <Field label={fr.settings.theme}>
            <Segmented<Theme>
              label={fr.settings.theme}
              value={s.theme}
              onChange={(theme) => s.update({ theme })}
              options={(['light', 'dark', 'system'] as const).map((v) => ({ value: v, label: fr.settings.themes[v] }))}
            />
          </Field>
          <Field label={fr.settings.textSize}>
            <Segmented<TextSize>
              label={fr.settings.textSize}
              value={s.textSize}
              onChange={(textSize) => s.update({ textSize })}
              options={(['normal', 'large', 'xlarge'] as const).map((v) => ({ value: v, label: fr.settings.textSizes[v] }))}
            />
          </Field>
          <Field label={fr.settings.motion}>
            <Segmented<MotionSetting>
              label={fr.settings.motion}
              value={s.motion}
              onChange={(motion) => s.update({ motion })}
              options={(['auto', 'reduced'] as const).map((v) => ({ value: v, label: fr.settings.motions[v] }))}
            />
          </Field>
          <Toggle id="set-avatar" label={fr.settings.avatar} checked={s.avatarVisible} onChange={(avatarVisible) => s.update({ avatarVisible })} />
          <Toggle id="set-autosend" label={fr.settings.autoSend} hint={fr.settings.autoSendHint} checked={s.autoSend} onChange={(autoSend) => s.update({ autoSend })} />
          <Toggle
            id="set-offline"
            label={fr.settings.offline}
            hint={fr.settings.offlineHint}
            checked={s.offline}
            disabled={OFFLINE_BUILD}
            onChange={(offline) => s.update({ offline })}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <p className="text-sm font-semibold text-ink-2">{label}</p>
      {children}
    </div>
  )
}

function Toggle({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <Label htmlFor={id} className="grid gap-0.5 text-[0.95rem] font-semibold text-ink">
        {label}
        {hint && <span className="text-sm font-normal text-muted">{hint}</span>}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  )
}
