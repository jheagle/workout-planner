import type { ReactNode, Ref } from 'react'
import { useId, useState } from 'react'
import { t } from '../text/t'

type PassphraseFieldProps = {
  /** Whose passphrase it is, so a password manager saves it for this account and not for another one on this site. */
  email: string,
  label: string,
  /** The id of the text that explains it. */
  aboutId: string,
  value: string,
  /** The field itself, to fill it in (typeInto). */
  ref?: Ref<HTMLInputElement>,
  /** Whether it's being made up now, or typed again: password managers do something else for each. */
  isNew?: boolean,
  onChange: (value: string) => void
}

/** A field for a passphrase: hidden, until the user wants to see what they typed. */
export default function PassphraseField({ email, label, aboutId, value, ref, isNew = false, onChange }: PassphraseFieldProps): ReactNode {
  const id = useId()
  const [isShown, setIsShown] = useState(false)
  return <div className="grid gap-1">
    {/* Only for password managers: they look for a name before the password. The card says it to everyone else */}
    <input type="text" name="username" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
    <label htmlFor={id} className="field-label">{label}</label>
    <input
      ref={ref} id={id} type={isShown ? 'text' : 'password'} required autoComplete={isNew ? 'new-password' : 'current-password'} autoCapitalize="none"
      autoCorrect="off" spellCheck={false} aria-describedby={aboutId} className="w-full text-lg" value={value} onChange={event => { onChange(event.target.value) }}
    />
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" checked={isShown} onChange={event => { setIsShown(event.target.checked) }} />
      {t('passphrase.show')}
    </label>
  </div>
}
