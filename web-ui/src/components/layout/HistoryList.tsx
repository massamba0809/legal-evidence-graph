import { useLiveQuery } from 'dexie-react-hooks'
import { MoreHorizontal, Pencil, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useRoute } from 'wouter'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { fr } from '@/i18n/fr'
import { clearHistory, deleteConversation, listConversations, renameConversation, setPinned, type ConversationRow } from '@/lib/db'
import { formatShortDate, formatTime } from '@/lib/format'
import { filterConversations, groupConversations, groupKey } from '@/lib/history'
import { cn } from '@/lib/utils'

/** Historique local : groupes par date, recherche plein texte, renommer, épingler, supprimer, tout effacer. */
export function HistoryList({ onNavigate }: { onNavigate?: () => void }) {
  const rows = useLiveQuery(listConversations, [], undefined)
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<ConversationRow | null>(null)
  const [deleting, setDeleting] = useState<ConversationRow | null>(null)
  const [clearing, setClearing] = useState(false)
  const [, params] = useRoute('/c/:id')
  const [, navigate] = useLocation()
  const groups = useMemo(() => groupConversations(filterConversations(rows ?? [], query)), [rows, query])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 p-3">
        <Button asChild className="w-full">
          <Link href="/" onClick={onNavigate}>
            <Plus aria-hidden />
            {fr.nav.newSearch}
          </Link>
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="history-search" className="sr-only">
            {fr.history.search}
          </label>
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={fr.history.search}
            className="min-h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-[0.95rem] text-ink placeholder:text-muted focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {rows && rows.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">{fr.history.empty}</p>}
        {rows && rows.length > 0 && groups.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">{fr.history.noMatch}</p>}
        {groups.map((group) => (
          <section key={group.key} aria-labelledby={`hg-${group.key}`} className="mb-3">
            <h3 id={`hg-${group.key}`} className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-muted">
              {group.label}
            </h3>
            <ul>
              {group.items.map((row) => {
                const active = params?.id === row.id
                const when = groupKey(row.updatedAt) === 'today' || groupKey(row.updatedAt) === 'yesterday' ? formatTime(row.updatedAt) : formatShortDate(row.updatedAt)
                return (
                  <li key={row.id} className="group relative">
                    <Link
                      href={`/c/${row.id}`}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-12 flex-col justify-center rounded-lg py-1.5 pl-3 pr-12 text-[0.92rem] no-underline transition-colors',
                        active ? 'bg-primary-soft text-ink shadow-[inset_3px_0_0_var(--sn-green)]' : 'text-ink-2 hover:bg-bg-subtle hover:text-ink',
                      )}
                    >
                      <span className="line-clamp-2 font-semibold leading-snug">
                        {row.pinned ? <Pin className="mr-1 inline size-3.5 -translate-y-px text-primary" aria-label={fr.history.groups.pinned} /> : null}
                        {row.title || fr.history.untitled}
                      </span>
                      <span className="text-xs text-muted">
                        {when} · {fr.history.questions(row.messageCount)}
                      </span>
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted opacity-100 hover:bg-surface hover:text-ink focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 data-[state=open]:opacity-100"
                          aria-label={`${fr.history.actions} : ${row.title}`}
                        >
                          <MoreHorizontal className="size-5" aria-hidden />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setRenaming(row)}>
                          <Pencil aria-hidden />
                          {fr.history.rename}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void setPinned(row.id, !row.pinned)}>
                          {row.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                          {row.pinned ? fr.history.unpin : fr.history.pin}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem danger onSelect={() => setDeleting(row)}>
                          <Trash2 aria-hidden />
                          {fr.history.delete}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="border-t border-border p-3">
        <p className="mb-2 text-xs text-muted">{fr.history.localOnly}</p>
        {rows && rows.length > 0 && (
          <Button variant="ghost" size="sm" className="w-full text-crit hover:bg-crit-bg hover:text-crit" onClick={() => setClearing(true)}>
            <Trash2 aria-hidden />
            {fr.history.clearAll}
          </Button>
        )}
      </div>

      <RenameDialog row={renaming} onClose={() => setRenaming(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={fr.history.deleteTitle}
        description={fr.history.deleteBody(deleting?.title ?? '')}
        confirmLabel={fr.history.confirmDelete}
        onConfirm={() => {
          const id = deleting?.id
          setDeleting(null)
          if (!id) return
          void deleteConversation(id).then(() => {
            if (params?.id === id) navigate('/')
          })
        }}
      />
      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title={fr.history.clearAllTitle}
        description={fr.history.clearAllBody}
        confirmLabel={fr.history.confirmClear}
        onConfirm={() => {
          setClearing(false)
          void clearHistory().then(() => navigate('/'))
        }}
      />
    </div>
  )
}

function RenameDialog({ row, onClose }: { row: ConversationRow | null; onClose: () => void }) {
  const [value, setValue] = useState('')
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(o) => {
        if (o && row) setValue(row.title)
        if (!o) onClose()
      }}
    >
      <DialogContent onOpenAutoFocus={() => row && setValue(row.title)}>
        <form
          className="grid gap-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (row) void renameConversation(row.id, value)
            onClose()
          }}
        >
          <DialogHeader>
            <DialogTitle>{fr.history.rename}</DialogTitle>
            <DialogDescription>{row?.title}</DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
            {fr.history.renameLabel}
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={90}
              className="min-h-11 rounded-lg border border-border-strong bg-surface px-3 text-[1rem] font-normal text-ink focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              {fr.history.cancel}
            </Button>
            <Button type="submit" disabled={!value.trim()}>
              {fr.history.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
