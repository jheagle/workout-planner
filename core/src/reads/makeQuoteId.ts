export type applyQuote = (string: string) => string

/**
 * An id as a query value: quoted, since ids are strings and a generated one (a UUID such as
 * 'aca3a0b4-5539-...') reads as subtraction when it isn't. A missing id stays missing, so the query still fails on it.
 * @param id
 * @returns {string|undefined|null}
 */
export const makeQuoteId = (quote: applyQuote) =>
    (id: string | undefined | null): string | undefined | null =>
        id === undefined || id === null ? id : quote(id)