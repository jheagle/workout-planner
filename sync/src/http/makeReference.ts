import { makeCode } from '../signIn/code.ts'

/** A new short name for one request, to find it in the log: 7F3-K2Q. It says nothing about who made it. */
export const makeReference = (): string => makeCode(6).replace(/^.../, '$&-')
