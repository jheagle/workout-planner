import type { FocusEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { filterExercises } from '../../../core/src/exercises/filterExercises'
import { searchExercises } from '../../../core/src/exercises/searchExercises'
import type { LoggingExercise } from '../../../core/src/logging/types'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { t } from '../text/t'

export type ExerciseGroup = {
  /** Shown above the group. Without it, its exercises are just in the list. */
  label?: string,
  exercises: LoggingExercise[]
}

type ExercisePickerProps = {
  groups: ExerciseGroup[],
  filters: ExerciseFilters,
  chosen: LoggingExercise | undefined,
  /** The name to show for an exercise. */
  nameOf: (exercise: LoggingExercise) => string,
  onChoose: (exercise: LoggingExercise) => void,
  /** Opens the form to add one, with what's typed so far. Without it, there is no button to add one. */
  onAdd?: ((typed: string) => void) | undefined
}

/** Pressing the list or the button keeps the field focused, or the list would close before the tap lands. */
const keepFocus = (event: MouseEvent): void => { event.preventDefault() }

/** The filter values that aren't an _id. */
const ANY = ''
const NO_EQUIPMENT = 'none'

/** Pick an exercise: type to search, filter by muscle or equipment, or go through the list. */
export default function ExercisePicker({ groups, filters, chosen, nameOf, onChoose, onAdd }: ExercisePickerProps): ReactNode {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [text, setText] = useState('')
  const [muscle, setMuscle] = useState(ANY)
  const [equipment, setEquipment] = useState(ANY)
  /** A press inside is on its way to a filter: some phones don't say where the focus goes. */
  const isPressing = useRef(false)
  /** The option the arrow keys are on; Enter picks it. */
  const [active, setActive] = useState<LoggingExercise>()

  const inGroups = (typed: string): ExerciseGroup[] => {
    const found = searchExercises(typed, filterExercises(groups.flatMap(({ exercises }) => exercises), {
      muscles: filters.muscles.find(({ _id }) => _id === muscle)?.muscles,
      equipment: equipment === NO_EQUIPMENT ? null : filters.equipment.find(({ _id }) => _id === equipment)?._id
    }))
    return groups
      .map(group => ({ ...group, exercises: found.filter(exercise => group.exercises.includes(exercise)) }))
      .filter(({ exercises }) => exercises.length > 0)
  }
  const shown = inGroups(text)
  const isFiltered = muscle !== ANY || equipment !== ANY
  const chosenName = chosen ? nameOf(chosen) : ''
  const options = shown.flatMap(({ exercises }) => exercises)
  const optionId = (exercise: LoggingExercise): string => `${id}-${exercise._id}`
  const activeId = isOpen && active ? optionId(active) : undefined

  // The phone's keyboard takes half the screen: put the field at the top, with the list under it
  useEffect(() => { if (isOpen) field.current?.scrollIntoView({ block: 'start' }) }, [isOpen])
  useEffect(() => { if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' }) }, [activeId])

  const open = (): void => {
    if (isOpen) return
    setIsOpen(true)
    setActive(chosen)
  }
  const close = (): void => {
    setIsOpen(false)
    setText('')
  }
  const search = (value: string): void => {
    // Closed, the field has the picked name in it: what's typed after it starts a new search
    const typed = !isOpen && value.startsWith(chosenName) ? value.slice(chosenName.length) : value
    setIsOpen(true)
    setText(typed)
    setActive(typed.trim() === '' ? undefined : inGroups(typed)[0]?.exercises[0])
  }
  const choose = (exercise: LoggingExercise): void => {
    close()
    onChoose(exercise)
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    // Enter and the arrows may belong to the keyboard's own suggestions
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      close()
    } else if (event.key === 'Enter') {
      // Never saves the line
      event.preventDefault()
      if (!isOpen) open()
      else if (active) choose(active)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!isOpen) {
        open()
        return
      }
      const at = active ? options.indexOf(active) : -1
      const next = event.key === 'ArrowDown' ? at + 1 : at < 0 ? options.length - 1 : at - 1
      setActive(options[(next + options.length) % options.length])
    }
  }

  const onBlur = (event: FocusEvent): void => {
    const isGoingToFilter = isPressing.current
    isPressing.current = false
    // A phone's own list for a filter can take the focus without saying so: only the search field closes the list then
    if (isGoingToFilter || event.currentTarget.contains(event.relatedTarget) || (event.relatedTarget === null && event.target !== field.current)) return
    close()
  }
  const filter = (label: string, value: string, onChange: (value: string) => void, choices: readonly { _id: string, name: string }[]): ReactNode => <div className="min-w-0">
    <label htmlFor={`${id}-${label}`} className="field-label">{label}</label>
    <select
      id={`${id}-${label}`}
      className="w-full"
      value={value}
      onChange={event => {
        onChange(event.target.value)
        setActive(undefined)
        setIsOpen(true)
      }}
    >
      <option value={ANY}>{t('picker.any')}</option>
      {choices.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
    </select>
  </div>

  return <div onBlur={onBlur}>
    <label htmlFor={`${id}-field`} className="field-label">{t('picker.exercise')}</label>
    <input
      ref={field}
      id={`${id}-field`}
      className="w-full scroll-mt-10 placeholder:text-muted"
      role="combobox"
      aria-expanded={isOpen}
      aria-controls={`${id}-list`}
      aria-autocomplete="list"
      aria-activedescendant={activeId}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      placeholder={chosenName || t('picker.hint')}
      value={isOpen ? text : chosenName}
      onClick={open}
      onChange={event => { search(event.target.value) }}
      onKeyDown={onKeyDown}
    />
    {(isOpen || isFiltered) && <div className="mt-2 grid grid-cols-2 gap-2" onPointerDown={() => { isPressing.current = document.activeElement === field.current }}>
      {filter(t('picker.muscle'), muscle, setMuscle, filters.muscles)}
      {filter(t('picker.equipment'), equipment, setEquipment, [{ _id: NO_EQUIPMENT, name: t('picker.noEquipment') }, ...filters.equipment])}
    </div>}
    <div id={`${id}-list`} role="listbox" aria-label={t('picker.list')} tabIndex={-1} onMouseDown={keepFocus} hidden={!isOpen || options.length === 0} className="mt-1 max-h-[45dvh] overflow-y-auto rounded-lg border border-edge bg-card">
      {isOpen && shown.map(({ label, exercises }) => <div key={label ?? ''} role={label ? 'group' : 'presentation'} aria-label={label}>
        {label && <div aria-hidden className="px-3 pt-3 text-sm font-semibold">{label}</div>}
        {exercises.map(exercise => <button
          key={exercise._id}
          id={optionId(exercise)}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={exercise === chosen}
          className={`flex w-full items-center rounded-none border-0 text-left aria-selected:font-semibold ${exercise === active ? 'bg-tint' : ''}`}
          onClick={() => { choose(exercise) }}
        >{nameOf(exercise)}</button>)}
      </div>)}
    </div>
    <p role="status" className={options.length > 0 ? 'sr-only' : 'mt-2'}>
      {isOpen && (text.trim() !== '' || isFiltered) && (options.length > 0
        ? t('picker.found', { count: options.length })
        : t(text.trim() === '' ? 'picker.nothingWithFilters' : isFiltered ? 'picker.nothingFiltered' : 'picker.nothing', { text: text.trim() }))}
    </p>
    {onAdd && <>
      {isOpen && <p className="mt-2 text-center text-sm text-muted">{t('picker.missing')}</p>}
      <button type="button" className="button-quiet -mb-2 mt-2 w-full" onMouseDown={keepFocus} onClick={() => { onAdd(text.trim()) }}>{t('picker.add')}</button>
    </>}
  </div>
}
