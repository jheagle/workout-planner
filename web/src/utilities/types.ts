export type NumericString = `${number}` | number

export type WeightUnit = 'kg' | 'lbs'

type OneToNine = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type ZeroToNine = 0 | OneToNine;

// Replace this in the unlikely occurance that we will have dates after 2099.
export type YYYY = `19${ZeroToNine}${ZeroToNine}` | `20${ZeroToNine}${ZeroToNine}`;
export type MM = `0${OneToNine}` | `1${0 | 1 | 2}`;
export type DD = `0${OneToNine}` | `${1 | 2}${ZeroToNine}` | `3${0 | 1}`;

export type DateString = `${YYYY}-${MM}-${DD}`;
