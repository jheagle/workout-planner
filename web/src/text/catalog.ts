import en from './en.json'

/** The name of a text, such as 'intro.skip'. */
export type TextKey = keyof typeof en
/** A text, or its plural forms: the one for { count } is used. {name} is a place to fill in. */
export type Text = string | ({ other: string } & Partial<Record<Intl.LDMLPluralRule, string>>)

/** Everything the app says to people, by name. */
export const catalog: Readonly<Record<TextKey, Text>> = en
