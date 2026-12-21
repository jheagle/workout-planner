<<<<<<< HEAD
import type { WeightUnit } from "./types";
=======
import type { WeightUnit } from "./types.ts";
>>>>>>> main

/**
 * A starting unit for someone who hasn't chosen one: lbs where it's the everyday unit (the US, Liberia, Myanmar),
 * kg everywhere else.
 * @param {string} [locale] - e.g. 'en-US'
 * @returns {string}
 */
export const defaultUnit = (locale: string = ''): WeightUnit => /-(US|LR|MM)\b/i.test(locale) ? 'lbs' : 'kg'
