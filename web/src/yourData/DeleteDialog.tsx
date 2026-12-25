import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { saveBackupFile } from '../backup/saveBackupFile'
import { readLastBackup } from '../data/backup/lastBackup'
import { deleteAllData } from '../data/store/deleteAllData'
import { t } from '../text/t'

/** What to type. Capitals or not doesn't matter: phones start with one. */
const WORD = t('delete.word')

type DeleteDialogProps = {
  onClose: () => void,
  /** A backup was saved from here. */
  onBackup: () => void,
  /** Everything is gone. */
  onDeleted: () => void
}

/** The last stop before everything on this phone is deleted: a backup first, then typing the word. */
export default function DeleteDialog({ onClose, onBackup, onDeleted }: DeleteDialogProps): ReactNode {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState('')
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const last = readLastBackup()

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])

  const backUp = async (): Promise<void> => {
    setProblem('')
    try {
      await saveBackupFile()
      onBackup()
      setMessage(t('delete.backedUp'))
    } catch {
      setProblem(t('delete.backUpFailed'))
    }
  }

  const deleteAll = async (): Promise<void> => {
    if (deleting) return
    if (typed.trim().toLowerCase() !== WORD) {
      setProblem(t('delete.typeFirst', { word: WORD }))
      return
    }
    setProblem('')
    setDeleting(true)
    try {
      await deleteAllData()
      onDeleted()
    } catch {
      setProblem(t('delete.failed'))
      setDeleting(false)
    }
  }

  return <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-rule bg-card p-4 text-foreground backdrop:bg-black/60">
    <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void deleteAll() }}>
      <h2 id={`${id}-heading`} className="text-xl font-semibold">{t('delete.title')}</h2>
      <p>{t('delete.warning')}</p>
      <p className="font-semibold">{last ? t('delete.lastBackup', { date: last }) : t('delete.noBackup')}</p>
      <button type="button" className="button-tint" onClick={() => { void backUp() }}>{t('delete.backUp')}</button>
      <p role="status">{message}</p>
      <div>
        <label htmlFor={`${id}-word`} className="field-label">{t('delete.typeWord', { word: WORD })}</label>
        <input id={`${id}-word`} type="text" autoComplete="off" autoCapitalize="none" className="w-full" value={typed} onChange={event => { setTyped(event.target.value) }} />
      </div>
      <p role="alert" className="font-semibold">{problem}</p>
      <div className="flex flex-wrap justify-between gap-4">
        <button type="button" className="button-quiet" onClick={onClose}>{t('delete.cancel')}</button>
        <button type="submit" aria-disabled={deleting} className="button-danger bg-danger text-card">{t('delete.confirm')}</button>
      </div>
    </form>
  </dialog>
}
