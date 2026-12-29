import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { t } from '../text/t'

type CodeFormProps = {
  /** Where the code went. */
  email: string,
  isBusy: boolean,
  onCode: (code: string) => void,
  /** Another code, or another address. */
  onAgain: () => void,
  /** What else to choose, before the button. */
  children: ReactNode
}

/** The second step of signing in: the code from the email. */
export default function CodeForm({ email, isBusy, onCode, onAgain, children }: CodeFormProps): ReactNode {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  // The button that was tapped is gone, and this is what comes next
  useEffect(() => { field.current?.focus({ preventScroll: true }) }, [])
  return <form className="grid gap-3" onSubmit={event => { event.preventDefault(); onCode(code) }}>
    <p id={`${id}-about`}>{t('account.sent', { email })}</p>
    <div>
      <label htmlFor={id} className="field-label">{t('account.code')}</label>
      {/* Password managers want to fill in the email address here. These data- ones ask them not to, and LastPass does it anyway.
          So the label doesn't say "email", and no code has an @ in it: what comes with one isn't taken. */}
      <input
        ref={field} id={id} name="one-time-code" type="text" required autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
        data-lpignore="true" data-1p-ignore="true" data-bwignore="true"
        aria-describedby={`${id}-about`} className="w-full text-lg tracking-widest" value={code} onChange={({ target: { value } }) => { if (!value.includes('@')) setCode(value) }}
      />
    </div>
    {children}
    <button type="submit" className="button-main" aria-disabled={isBusy}>{t('account.signIn')}</button>
    <button type="button" className="button-quiet" onClick={onAgain}>{t('account.again')}</button>
  </form>
}
