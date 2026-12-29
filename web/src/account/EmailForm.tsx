import type { ReactNode } from 'react'
import { useId } from 'react'
import { t } from '../text/t'

type EmailFormProps = {
  email: string,
  isBusy: boolean,
  onChange: (email: string) => void,
  onSend: () => void,
  /** What else to choose, before the button. */
  children: ReactNode
}

/** The first step of signing in: where to send the code. */
export default function EmailForm({ email, isBusy, onChange, onSend, children }: EmailFormProps): ReactNode {
  const id = useId()
  return <form className="grid gap-3" onSubmit={event => { event.preventDefault(); onSend() }}>
    <p id={`${id}-about`}>{t('account.about')}</p>
    <div>
      <label htmlFor={id} className="field-label">{t('account.email')}</label>
      <input id={id} type="email" required autoComplete="email" aria-describedby={`${id}-about`} className="w-full" value={email} onChange={event => { onChange(event.target.value) }} />
    </div>
    {children}
    <button type="submit" className="button-tint" aria-disabled={isBusy}>{t('account.send')}</button>
  </form>
}
