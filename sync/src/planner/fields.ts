import { isRecord } from '../../../core/src/utilities/isRecord.ts'
import { Refused } from '../http/Refused.ts'
import { limits } from './limits.ts'

/** Gives a value back when it's what it has to be. The path is for the reason, and never has anything that was sent. */
type Reader<Value> = (value: unknown, path: string) => Value
type Readers = Record<string, Reader<unknown>>
type Shape<Fields extends Readers> = { [Field in keyof Fields]: ReturnType<Fields[Field]> }

const refuse = (path: string, problem: string): never => { throw new Refused(400, `${path} ${problem}`) }

const text = (pattern: RegExp): Reader<string> => (value, path) =>
  typeof value === 'string' && pattern.test(value) ? value : refuse(path, "isn't a text it can be")

const number = (least: number, most: number): Reader<number> => (value, path) =>
  typeof value === 'number' && value >= least && value <= most ? value : refuse(path, `has to be a number from ${String(least)} to ${String(most)}`)

/** An id or a readable key: letters, digits, - and _. */
const key = text(new RegExp(`^[\\w-]{1,${String(limits.name)}}$`))

/** Small readers that read a request field by field. What they don't name is refused, so nothing else gets through. */
export const fields = {
  text,
  number,
  whole: (least: number, most: number): Reader<number> => (value, path) => {
    const read = number(least, most)(value, path)
    return Number.isInteger(read) ? read : refuse(path, 'has to be a whole number')
  },
  key,
  /** One line, without control characters. */
  line: (most: number): Reader<string> => text(new RegExp(`^[^\\p{C}\\p{Zl}\\p{Zp}]{1,${String(most)}}$`, 'u')),
  yesNo: ((value, path) => typeof value === 'boolean' ? value : refuse(path, 'has to be true or false')) as Reader<boolean>,
  oneOf: <Word extends string>(words: readonly Word[]): Reader<Word> => (value, path) =>
    words.find(word => word === value) ?? refuse(path, "isn't one it can be"),
  orNull: <Value>(read: Reader<Value>): Reader<Value | null> => (value, path) => value === null ? null : read(value, path),
  /** It may be missing. */
  orNone: <Value>(read: Reader<Value>): Reader<Value | undefined> => (value, path) => value === undefined ? undefined : read(value, path),
  list: <Value>(read: Reader<Value>, most: number): Reader<Value[]> => (value, path) => {
    if (!Array.isArray(value) || value.length > most) return refuse(path, `has to be a list of ${String(most)} at most`)
    return value.map((item: unknown, index) => read(item, `${path}[${String(index)}]`))
  },
  /** Any keys, all with the same kind of value. */
  byKey: <Value>(read: Reader<Value>, most: number): Reader<Record<string, Value>> => (value, path) => {
    if (!isRecord(value) || Object.keys(value).length > most) return refuse(path, `has to be an object of ${String(most)} at most`)
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [key(name, `a key of ${path}`), read(item, `${path}[]`)]))
  },
  /** An object with these fields and no others. */
  shape: <Fields extends Readers>(readers: Fields): Reader<Shape<Fields>> => (value, path) => {
    if (!isRecord(value)) return refuse(path, 'has to be an object')
    if (Object.keys(value).some(key => !Object.hasOwn(readers, key))) return refuse(path, "has a field that isn't allowed")
    return Object.fromEntries(Object.entries(readers)
      .map(([field, read]) => [field, read(value[field], `${path}.${field}`)])
      .filter(([, read]) => read !== undefined)) as Shape<Fields>
  }
}
