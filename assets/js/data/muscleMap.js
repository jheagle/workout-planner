/**
 * The muscle map: every muscle (some split into regions that training can target separately) and how much of each
 * exercise's work each muscle does. Worked out with Joshua on 2026-11-26 (WP-1; the discussion and the reasons are in
 * tm's WP/muscle-map).
 *
 * Rules:
 * - An exercise links to a region where its muscle has them (Chest: upper, mid/lower), otherwise to the muscle.
 * - A rank is the muscle's share of the work, 0-100: 100 the target, 60-80 strong, 30-50 minor. Estimates, to be
 *   fine-tuned.
 * - No stabilizers, except the core on lifts that need heavy bracing (squats including hack and Smith, deadlifts,
 *   RDLs, standing presses): abs, obliques and erector spinae get about 20.
 * - An exercise is mapped for its usual form (cable cross: high to low).
 * @module muscleMap
 */
import { nameKey } from './sheetImport.js'

/**
 * Every muscle, by key (WP-60: the database gives each a UUID `_id`; code names muscles by key). The first 14 are the
 * ones the app started with; a muscle with regions is a parent, and its regions name its key in `parent`, which is
 * stored as the parent's id in `parent_id`. Parents come before their regions.
 * @type {Array<{key: string, name: string, alias: string, parent: (string|undefined)}>}
 */
export const muscles = [
  { key: 'abs', name: 'Abdominal', alias: 'abs' },
  { key: 'biceps', name: 'Biceps', alias: '' },
  { key: 'calves', name: 'Calves', alias: '' },
  { key: 'gastrocnemius', name: 'Gastrocnemius', alias: 'calves, straight knee', parent: 'calves' },
  { key: 'soleus', name: 'Soleus', alias: 'calves, bent knee', parent: 'calves' },
  { key: 'delts', name: 'Deltoids', alias: 'shoulders' },
  { key: 'delt_front', name: 'Front deltoid', alias: 'front of the shoulder', parent: 'delts' },
  { key: 'delt_side', name: 'Side deltoid', alias: 'side of the shoulder', parent: 'delts' },
  { key: 'delt_rear', name: 'Rear deltoid', alias: 'back of the shoulder', parent: 'delts' },
  { key: 'erector_spinae', name: 'Erector Spinae', alias: 'lower back, along the spine' },
  { key: 'forearms', name: 'Forearms', alias: 'grip' },
  { key: 'forearm_flexors', name: 'Forearm flexors', alias: 'grip, wrist curls', parent: 'forearms' },
  { key: 'forearm_extensors', name: 'Forearm extensors', alias: 'back of the forearm', parent: 'forearms' },
  { key: 'glutes', name: 'Glutes', alias: 'glutes' },
  { key: 'glute_max', name: 'Gluteus maximus', alias: 'glutes', parent: 'glutes' },
  { key: 'glute_medius', name: 'Gluteus medius', alias: 'side glutes, hip abductors', parent: 'glutes' },
  { key: 'hamstrings', name: 'Hamstrings', alias: 'back of the thigh' },
  { key: 'lats', name: 'Latissimus Dorsi', alias: 'lats' },
  { key: 'obliques', name: 'Obliques', alias: 'sides of the abs' },
  { key: 'chest', name: 'Pectorals', alias: 'chest' },
  { key: 'chest_upper', name: 'Upper chest', alias: 'clavicular head', parent: 'chest' },
  { key: 'chest_mid_lower', name: 'Mid and lower chest', alias: 'sternocostal head', parent: 'chest' },
  { key: 'quads', name: 'Quadriceps', alias: 'quads' },
  { key: 'traps', name: 'Trapezius', alias: 'traps' },
  { key: 'traps_upper', name: 'Upper traps', alias: 'neck to shoulders', parent: 'traps' },
  { key: 'traps_mid_lower', name: 'Mid and lower traps', alias: 'between the shoulder blades', parent: 'traps' },
  { key: 'triceps', name: 'Triceps', alias: '' },
  { key: 'triceps_long', name: 'Triceps long head', alias: 'worked most overhead', parent: 'triceps' },
  { key: 'triceps_lateral_medial', name: 'Triceps lateral and medial heads', alias: 'worked most in pushdowns', parent: 'triceps' },
  { key: 'rotator_cuff', name: 'Rotator cuff', alias: 'shoulder rotators' },
  { key: 'rhomboids', name: 'Rhomboids', alias: 'mid back' },
  { key: 'brachialis', name: 'Brachialis', alias: 'with brachioradialis: hammer and reverse curls' },
  { key: 'hip_flexors', name: 'Hip flexors', alias: 'front of the hip' },
  { key: 'adductors', name: 'Adductors', alias: 'inner thigh' }
]

/** Short names for the muscle keys used in the shares below. */
const U = 'chest_upper'
const M = 'chest_mid_lower'
const FD = 'delt_front'
const SD = 'delt_side'
const RD = 'delt_rear'
const TL = 'triceps_long'
const TLM = 'triceps_lateral_medial'
const BI = 'biceps'
const BR = 'brachialis'
const FF = 'forearm_flexors'
const FE = 'forearm_extensors'
const LATS = 'lats'
const RH = 'rhomboids'
const UT = 'traps_upper'
const MT = 'traps_mid_lower'
const RC = 'rotator_cuff'
const ES = 'erector_spinae'
const ABS = 'abs'
const OBL = 'obliques'
const HF = 'hip_flexors'
const Q = 'quads'
const H = 'hamstrings'
const GX = 'glute_max'
const GM = 'glute_medius'
const ADD = 'adductors'
const GAS = 'gastrocnemius'
const SOL = 'soleus'

/**
 * Triceps in a press, push-up or dip: the share goes to the lateral and medial heads, and the long head gets about 60%
 * of it (to the nearest 10).
 * @param {number} share
 * @returns {Object<string, number>}
 */
const pressTriceps = share => ({ [TLM]: share, [TL]: Math.round(share * 0.6 / 10) * 10 })

/** The core share on lifts that need heavy bracing (erector spinae keeps a bigger share where it has one). */
const CORE = { [ABS]: 20, [OBL]: 20, [ES]: 20 }

/**
 * Each exercise's muscles, by exercise name (matched without case or spacing) to muscle or region key and share.
 * @type {Object<string, Object<string, number>>}
 */
export const exerciseShares = {
  // Chest presses and flys
  'Barbell bench press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'Chest Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'MTS Chest Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'Iso-lateral Bench Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'Dumbbell Chest Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(40) },
  'Barbell Incline Press': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(50) },
  'Dumbbell Incline Press': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(40) },
  'MTS Incline Press': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(50) },
  'Smith Incline Bench': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(50) },
  'MTS Decline Press': { [U]: 40, [M]: 100, [FD]: 30, ...pressTriceps(50) },
  'Dumbbell flys': { [U]: 60, [M]: 100, [FD]: 40 },
  'Pec Fly': { [U]: 60, [M]: 100, [FD]: 30 },
  'Cable Pec Cross': { [U]: 40, [M]: 100, [FD]: 30 },
  'TRX Fly': { [U]: 60, [M]: 100, [FD]: 50 },

  // Push-ups and dips
  'Decline Push-ups': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(50) },
  'Diamond push-ups': { [U]: 50, [M]: 70, [FD]: 50, ...pressTriceps(100) },
  'Pike Push-ups': { [U]: 40, [FD]: 100, [SD]: 40, ...pressTriceps(60) },
  'Triceps Dips': { [M]: 60, [FD]: 50, ...pressTriceps(100) },
  // The assisted pull-up/dip machine: kneeling on a pad, so a bit less core than the free version (no core shares
  // here anyway); otherwise the same muscles. Added 2026-11-28 (LJS-2).
  'Assisted Dips': { [M]: 60, [FD]: 50, ...pressTriceps(100) },
  'Seated Dip': { [M]: 50, [FD]: 30, ...pressTriceps(100) },
  'Biceps Push-ups': { [U]: 40, [M]: 50, [FD]: 70, ...pressTriceps(100), [BI]: 40 },

  // Shoulders (all presses seated: no core share)
  'Shoulder Press': { [FD]: 100, [SD]: 60, ...pressTriceps(60), [UT]: 30 },
  'MTS Shoulders Press': { [FD]: 100, [SD]: 60, ...pressTriceps(60), [UT]: 30 },
  'Arnold Press': { [FD]: 100, [SD]: 70, ...pressTriceps(50), [UT]: 30 },
  'Cable Arnold Press': { [FD]: 100, [SD]: 70, ...pressTriceps(50), [UT]: 30 },
  'Dumbbell Front Raise': { [FD]: 100, [SD]: 30, [U]: 30 },
  'Cable Front delt': { [FD]: 100, [SD]: 30, [U]: 30 },
  'Dumbbell Lateral Raise': { [FD]: 30, [SD]: 100, [UT]: 40 },
  'Cable Lateral Raise': { [FD]: 30, [SD]: 100, [UT]: 40 },
  'Dumbbell Leaning Lateral Raises': { [FD]: 20, [SD]: 100, [UT]: 30 },
  'Lateral Raises': { [FD]: 30, [SD]: 100, [UT]: 30 },
  'Rear delt': { [RD]: 100, [MT]: 60, [RH]: 60, [RC]: 30 },
  'Rear Delt, Unilateral': { [RD]: 100, [MT]: 60, [RH]: 60, [RC]: 30 },
  'Cable Rear Delt': { [RD]: 100, [MT]: 50, [RH]: 50, [RC]: 30 },
  'TRX face pulls': { [RD]: 100, [MT]: 70, [RH]: 70, [RC]: 60, [BI]: 30 },
  'Dumbbell External Rotation': { [RD]: 30, [RC]: 100 },
  'Shoulder 6 ways': { [FD]: 90, [SD]: 100, [UT]: 60, [RC]: 30, [U]: 30 },

  // Back
  'Pull-ups': { [LATS]: 100, [RH]: 50, [MT]: 50, [RD]: 30, [BI]: 50, [BR]: 50, [FF]: 40 },
  'Assisted Pull-ups': { [LATS]: 100, [RH]: 50, [MT]: 50, [RD]: 30, [BI]: 50, [BR]: 50, [FF]: 40 },
  'Chin-ups': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 80, [BR]: 50, [FF]: 40 },
  'Mixed grip chin/pull-up': { [LATS]: 100, [RH]: 50, [MT]: 50, [RD]: 20, [BI]: 60, [BR]: 50, [FF]: 40 },
  'Archer Pull-ups': { [LATS]: 100, [RH]: 50, [MT]: 50, [RD]: 20, [BI]: 60, [BR]: 50, [FF]: 50 },
  'One-arm chin-up': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 80, [BR]: 60, [FF]: 60, [OBL]: 30 },
  'High pull-ups': { [LATS]: 100, [RH]: 70, [MT]: 70, [RD]: 40, [BI]: 60, [BR]: 50, [FF]: 50 },
  'L-sit Chin-ups': { [LATS]: 100, [RH]: 40, [MT]: 40, [BI]: 80, [BR]: 50, [FF]: 40, [HF]: 80, [ABS]: 60 },
  'Monkey Bars': { [LATS]: 100, [RH]: 30, [MT]: 30, [BI]: 50, [BR]: 50, [FF]: 80, [OBL]: 20 },
  'Lat Pulldown': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Front pulldown': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 50, [BR]: 40, [FF]: 30 },
  'MTS Front Pulldown': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 50, [BR]: 40, [FF]: 30 },
  'MTS HIgh Row': { [LATS]: 100, [RH]: 60, [MT]: 60, [RD]: 40, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Dumbbell Rows': { [LATS]: 100, [RH]: 70, [MT]: 70, [RD]: 40, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Cable Rows': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  'MTS Row': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Dual Pulley Row': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Mid Row': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  'T-bar row': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Inverse Body Rows': { [LATS]: 80, [RH]: 100, [MT]: 100, [RD]: 60, [BI]: 50, [BR]: 40, [FF]: 30 },
  'Back Extension': { [ES]: 100, [GX]: 60, [H]: 50 },

  // Arms
  'Biceps curl (machine)': { [BI]: 100, [BR]: 50, [FF]: 30 },
  'MTS Biceps Curl': { [BI]: 100, [BR]: 50, [FF]: 30 },
  'Preacher Curl': { [BI]: 100, [BR]: 60, [FF]: 30 },
  'Dumbbell Preacher Curl': { [BI]: 100, [BR]: 60, [FF]: 30 },
  'EZ-Bar Preacher Curl': { [BI]: 100, [BR]: 60, [FF]: 30 },
  'Dumbbell Hammer Curls': { [BI]: 60, [BR]: 100, [FF]: 30, [FE]: 50 },
  'EZ-Bar Reverse Curl': { [BI]: 40, [BR]: 100, [FE]: 70 },
  // Joshua's way: hammer grip up, palms down on the way down
  'Zottman Curls': { [BI]: 50, [BR]: 100, [FF]: 30, [FE]: 70 },
  'Dumbbell Wrist Curl': { [FF]: 100 },
  'Triceps Pushdown': { [TL]: 60, [TLM]: 100 },
  'Unilateral Triceps Pushdown': { [TL]: 60, [TLM]: 100 },
  // Overhead
  'Cable Triceps Extension': { [TL]: 100, [TLM]: 70 },
  'Dumbbell Triceps Extension': { [TL]: 100, [TLM]: 70 },
  // The fixed machine
  'Triceps Extension': { [TL]: 70, [TLM]: 100 },
  // A single-arm cable kickback
  'Unilateral Cable Extensions': { [TL]: 60, [TLM]: 100 },

  // Legs
  'Barbell Squat': { [Q]: 100, [H]: 30, [GX]: 80, [GM]: 30, [ADD]: 60, ...CORE, [ES]: 40 },
  'Smith Squat': { [Q]: 100, [H]: 30, [GX]: 70, [ADD]: 50, ...CORE },
  'Hack Squat': { [Q]: 100, [H]: 20, [GX]: 60, [ADD]: 50, ...CORE },
  'V-Squat': { [Q]: 100, [H]: 20, [GX]: 70, [ADD]: 50, ...CORE },
  'Leg Press': { [Q]: 100, [H]: 20, [GX]: 60, [ADD]: 50 },
  'Linear Leg Press': { [Q]: 100, [H]: 20, [GX]: 60, [ADD]: 50 },
  'Jump Squats': { [Q]: 100, [H]: 30, [GX]: 70, [GAS]: 50, [SOL]: 30 },
  'Pistol Squat': { [Q]: 100, [H]: 20, [GX]: 70, [GM]: 50, [ADD]: 40, [ABS]: 20, [HF]: 30 },
  'Kettlebell Bulgarian Split Squats': { [Q]: 100, [H]: 30, [GX]: 80, [GM]: 50, [ADD]: 50 },
  'Smith Bulgarian Split Squats': { [Q]: 100, [H]: 30, [GX]: 80, [GM]: 50, [ADD]: 50 },
  Deadlift: { [Q]: 60, [H]: 80, [GX]: 100, [ADD]: 50, ...CORE, [ES]: 80, [FF]: 60, [UT]: 40, [LATS]: 30 },
  'Romanian Deadlift': { [H]: 100, [GX]: 90, [ADD]: 40, ...CORE, [ES]: 60, [FF]: 40 },
  'Dumbbell Romanian Deadlift': { [H]: 100, [GX]: 90, [ADD]: 40, ...CORE, [ES]: 50, [FF]: 30 },
  'Kickstand RDL': { [H]: 100, [GX]: 90, [GM]: 40, [ADD]: 30, ...CORE, [ES]: 40 },
  'Hip Thrust': { [Q]: 30, [H]: 40, [GX]: 100, [GM]: 30, [ADD]: 30 },
  'Hip Abduction': { [GX]: 50, [GM]: 100 },
  'Hip Adduction': { [ADD]: 100 },
  'MTS Leg Extension': { [Q]: 100 },
  'Seated Leg Extensions': { [Q]: 100 },
  'Prone Leg Curl': { [H]: 100, [GAS]: 30 },
  'Seated leg curl': { [H]: 100, [GAS]: 30 },
  'MTS Kneeling Leg Curl': { [H]: 100, [GAS]: 30 },
  'Standing Calf Raises': { [GAS]: 100, [SOL]: 60 },
  'Unilateral Standing Calf Raises': { [GAS]: 100, [SOL]: 60 },
  'Calf raise, leg press': { [GAS]: 100, [SOL]: 60 },
  'Seated Calf Raises': { [GAS]: 30, [SOL]: 100 },
  'Horizontal Calf': { [GAS]: 100, [SOL]: 60 },
  'Unilateral Horizontal Calf': { [GAS]: 100, [SOL]: 60 },

  // Core
  'Abdominal Crunch': { [ABS]: 100, [OBL]: 30 },
  'MTS Abdominal Crunch': { [ABS]: 100, [OBL]: 30 },
  'Ab Core': { [ABS]: 100, [OBL]: 30, [HF]: 50 },
  'Ab Core, twist': { [ABS]: 80, [OBL]: 100, [HF]: 50 },
  'Decline Crunch': { [ABS]: 100, [OBL]: 30, [HF]: 40 },
  'Ab Wheel': { [ABS]: 100, [OBL]: 40, [HF]: 30, [LATS]: 40 },
  'Dragon Flag': { [ABS]: 100, [OBL]: 40, [HF]: 50, [LATS]: 40 },
  Plank: { [ABS]: 100, [OBL]: 50, [FD]: 30 },
  'Plank knee touches': { [ABS]: 100, [OBL]: 60, [HF]: 50 },
  'Side Plank': { [ABS]: 40, [OBL]: 100, [GM]: 40 },
  'Hand-to-Foot ball pass': { [ABS]: 100, [HF]: 80 },
  'Hanging Legs Raises': { [ABS]: 100, [OBL]: 30, [HF]: 90, [FF]: 40, [LATS]: 20 },
  'Mixed grip leg raises': { [ABS]: 100, [OBL]: 30, [HF]: 90, [FF]: 40, [LATS]: 20 },
  'Hanging Knee raise': { [ABS]: 60, [HF]: 100, [FF]: 40 },
  'Hanging L Sit': { [ABS]: 70, [HF]: 100, [FF]: 50, [LATS]: 20 },
  "Captain's chair leg raises": { [ABS]: 70, [OBL]: 30, [HF]: 100 },
  "Captain's Chair L sit": { [ABS]: 70, [HF]: 100 },
  'L-Sit Flutter Kicks': { [ABS]: 80, [HF]: 100 },
  'Hanging Knee cross': { [ABS]: 50, [OBL]: 100, [HF]: 70, [FF]: 40 },
  'Hanging core twist': { [ABS]: 50, [OBL]: 100, [HF]: 50, [FF]: 40 },

  // From the history import (WP-11), mapped in WP-30 (draft 2026-12-08) from Joshua's notes on each one
  // Chest
  'Smith Bench Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'Decline Dumbbell Bench Press': { [U]: 40, [M]: 100, [FD]: 30, ...pressTriceps(40) },
  'Cable Incline Press': { [U]: 100, [M]: 60, [FD]: 70, ...pressTriceps(40) },
  'Cable Fly': { [U]: 60, [M]: 100, [FD]: 30 },
  // Rings: the same muscles as the fixed version plus the stability work (rotator cuff; core on dips)
  'Ring Pec Fly': { [U]: 60, [M]: 100, [FD]: 50, [RC]: 40 },
  'Push-ups': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(50) },
  'Ring Push-ups': { [U]: 70, [M]: 100, [FD]: 60, ...pressTriceps(50), [RC]: 40 },
  // Dips: chest dips lean forward (more chest stretch), ring dips add a lot of stability, L-sit dips more core and triceps
  'Chest Dips': { [U]: 30, [M]: 100, [FD]: 60, ...pressTriceps(70) },
  'Ring Dips': { [U]: 30, [M]: 100, [FD]: 70, ...pressTriceps(80), [RC]: 50, [ABS]: 20 },
  'L-Sit Dips': { [M]: 50, [FD]: 50, ...pressTriceps(100), [ABS]: 50, [HF]: 70 },
  // Shoulders (seated unless standing is in the name: no core share)
  'Dumbbell Shoulder Press': { [FD]: 100, [SD]: 60, ...pressTriceps(60), [UT]: 30, [RC]: 30 },
  'Cable Shoulder Press': { [FD]: 100, [SD]: 60, ...pressTriceps(60), [UT]: 30 },
  // Standing: the core share, like a standing overhead press
  'EZ-Bar Overhead Press': { [FD]: 100, [SD]: 60, ...pressTriceps(60), [UT]: 40, ...CORE },
  'EZ-Bar Front Raise': { [FD]: 100, [SD]: 30, [U]: 30 },
  'TRX Shoulder Fly': { [RD]: 100, [MT]: 70, [RH]: 70, [RC]: 40 },
  // Back
  'Seated Machine Row': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30 },
  // Standing bent-over: the core share and more erector spinae (muscle map note)
  'Barbell Rows': { [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 40, ...CORE, [ES]: 40 },
  // Neutral grip: more arm (biceps, brachialis), less lat bias than pronated pull-ups
  'Neutral Grip Pull-ups': { [LATS]: 100, [RH]: 40, [MT]: 40, [RD]: 20, [BI]: 70, [BR]: 70, [FF]: 40 },
  'L-sit High Pull-ups': { [LATS]: 100, [RH]: 70, [MT]: 70, [RD]: 40, [BI]: 60, [BR]: 50, [FF]: 50, [ABS]: 60, [HF]: 80 },
  'Ring Pull-ups': { [LATS]: 100, [RH]: 50, [MT]: 50, [RD]: 30, [BI]: 60, [BR]: 60, [FF]: 50, [RC]: 30 },
  'Dead hang': { [FF]: 100, [LATS]: 20 },
  'GHD Back Extension': { [ES]: 100, [GX]: 70, [H]: 60 },
  // Arms
  'Barbell Curl': { [BI]: 100, [BR]: 50, [FF]: 40 },
  'EZ-Bar Curl': { [BI]: 100, [BR]: 50, [FF]: 30 },
  'Cable Biceps Curl': { [BI]: 100, [BR]: 50, [FF]: 30 },
  'TRX Biceps Curl': { [BI]: 100, [BR]: 50, [FF]: 30 },
  'Rotational Dumbbell Curl': { [BI]: 100, [BR]: 70, [FF]: 30 },
  'Reverse Barbell Curl': { [BI]: 40, [BR]: 100, [FE]: 70 },
  'Dumbbell Forearm Curl': { [FF]: 100 },
  // Lying, lowered to the forehead: the long head works under stretch
  'EZ-Bar Skull Crushers': { [TL]: 100, [TLM]: 80 },
  // Legs
  'Bodyweight Squats': { [Q]: 100, [H]: 20, [GX]: 60, [ADD]: 40 },
  'Dumbbell Squat': { [Q]: 100, [H]: 30, [GX]: 70, [ADD]: 50, [FF]: 30, ...CORE },
  'Unilateral Seated Leg Extension': { [Q]: 100 },
  'Unilateral Leg Curl': { [H]: 100, [GAS]: 30 },
  'Glute Extension': { [GX]: 100, [H]: 40 },
  'Box Jumps': { [Q]: 100, [H]: 30, [GX]: 70, [GAS]: 50, [SOL]: 30 },
  // From the signs on a cable machine with two arms (Cybex FT-360). In the squats and the extension the arms work too: the
  // cables pull them down
  'Cable Standing Chest Press': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(40) },
  'Cable Overhead Squat': { [Q]: 100, [H]: 20, [GX]: 60, [ADD]: 40, [FD]: 40, [UT]: 30, ...CORE },
  'Cable Single Leg Squat': { [Q]: 100, [H]: 20, [GX]: 70, [GM]: 50, [ADD]: 40, [FD]: 30, ...CORE },
  'Cable Back and Shoulder Extension': { [ES]: 100, [GX]: 60, [H]: 50, [FD]: 70, [SD]: 30, [UT]: 30 },
  // Its sign says adduction: the arms come together in a fly, with a lunge forward
  'Cable Lunge Adduction (fly)': { [U]: 60, [M]: 100, [FD]: 30, [Q]: 50, [GX]: 40 },
  'Cable Split Squat Press': { [Q]: 100, [H]: 30, [GX]: 80, [GM]: 50, [ADD]: 50, [FD]: 70, [SD]: 40, ...pressTriceps(40), ...CORE },
  'Cable Rotation Flexion (wood chop)': { [OBL]: 100, [ABS]: 60, [LATS]: 30 },
  // One arm presses while the other rows, then the other way around
  'Cable Push Pull': { [U]: 70, [M]: 100, [FD]: 50, ...pressTriceps(40), [LATS]: 90, [RH]: 100, [MT]: 100, [RD]: 50, [BI]: 50, [BR]: 40, [FF]: 30, [OBL]: 30 },
  // Core
  'Incline Sit-ups': { [ABS]: 100, [OBL]: 30, [HF]: 60 },
  'Hanging Leg Raise Twist': { [ABS]: 60, [OBL]: 100, [HF]: 80, [FF]: 40 }
}

/** Equipment added with WP-30 (the history used gear the sheet never did). */
export const equipment = [
  { key: 'gymnastic_rings', name: 'gymnastic rings' },
  { key: 'glute_ham_developer', name: 'glute-ham developer (GHD)' },
  { key: 'plyo_box', name: 'plyo box' }
]

/**
 * The equipment each exercise needs (by key), for exercises mapped after the sheet import (which set the rest). Only adds
 * links: an exercise's existing equipment stays. Bodyweight exercises need none.
 */
export const exerciseEquipment = {
  'Smith Bench Press': ['smith_machine', 'bench'],
  'Decline Dumbbell Bench Press': ['dumbbells', 'decline_bench'],
  'Cable Incline Press': ['cable_machine', 'bench'],
  'Cable Fly': ['cable_machine'],
  'Ring Pec Fly': ['gymnastic_rings'],
  'Ring Push-ups': ['gymnastic_rings'],
  'Chest Dips': ['dip_bars'],
  'Ring Dips': ['gymnastic_rings'],
  'L-Sit Dips': ['dip_bars'],
  'Dumbbell Shoulder Press': ['dumbbells', 'bench'],
  'Cable Shoulder Press': ['cable_machine'],
  'EZ-Bar Overhead Press': ['ez_bar'],
  'EZ-Bar Front Raise': ['ez_bar'],
  'TRX Shoulder Fly': ['suspension_trainer_trx'],
  'Seated Machine Row': ['machine'],
  'Barbell Rows': ['barbell'],
  'Neutral Grip Pull-ups': ['pull_up_bar'],
  'L-sit High Pull-ups': ['pull_up_bar'],
  'Ring Pull-ups': ['gymnastic_rings'],
  'Dead hang': ['pull_up_bar'],
  'GHD Back Extension': ['glute_ham_developer'],
  'Barbell Curl': ['barbell'],
  'EZ-Bar Curl': ['ez_bar'],
  'Cable Biceps Curl': ['cable_machine'],
  'TRX Biceps Curl': ['suspension_trainer_trx'],
  'Rotational Dumbbell Curl': ['dumbbells'],
  'Reverse Barbell Curl': ['barbell'],
  'Dumbbell Forearm Curl': ['dumbbells'],
  'EZ-Bar Skull Crushers': ['ez_bar', 'bench'],
  'Dumbbell Squat': ['dumbbells'],
  'Unilateral Seated Leg Extension': ['machine'],
  'Unilateral Leg Curl': ['machine'],
  'Glute Extension': ['machine'],
  'Box Jumps': ['plyo_box'],
  'Incline Sit-ups': ['decline_bench'],
  'Hanging Leg Raise Twist': ['pull_up_bar'],
  'Cable Standing Chest Press': ['cable_machine'],
  'Cable Overhead Squat': ['cable_machine'],
  'Cable Single Leg Squat': ['cable_machine'],
  'Cable Back and Shoulder Extension': ['cable_machine'],
  'Cable Lunge Adduction (fly)': ['cable_machine'],
  'Cable Split Squat Press': ['cable_machine'],
  'Cable Rotation Flexion (wood chop)': ['cable_machine'],
  'Cable Push Pull': ['cable_machine']
}

/** Descriptions written for users, by exercise name. */
export const exerciseDescriptions = {
  'Shoulder 6 ways': [
    'Shoulder combo: a light-weight sequence that works all three heads of the shoulder. Good as a warm-up before',
    'shoulder work or as a cooldown at the end.',
    '1. Stand with a light dumbbell in each hand at your sides.',
    '2. Lift (lateral raise): raise your arms out to the sides until they\'re level with your shoulders, making a "T".',
    '3. Sweep forward: keep your arms straight and at shoulder height, and sweep them forward until they point straight ahead.',
    '4. Lift (front raise): raise your arms the rest of the way until they\'re straight overhead.',
    '5. Reverse, slowly: lower to shoulder height in front, sweep back out to the "T", then lower to your sides.',
    'Keep the weight light and move with control, especially on the way down.'
  ].join('\n'),
  'L-Sit Flutter Kicks': [
    'Done in a captain\'s chair. Works the hip flexors and abs, one leg at a time.',
    '1. Support yourself on your forearms, back against the pad, and raise both legs straight out in front into an L.',
    '2. Keep one leg up. Slowly lower the other, then raise it back to the L. That\'s one rep for that leg.',
    '3. Switch legs and repeat. Count each leg when it gets back to the L, and finish on an even number so both legs do the same work.',
    '4. Optional finish: one slow, strict lowering and raising of both legs together, for a stretch (not counted).',
    'Keep your lower back against the pad; don\'t let the hips tip forward as a leg lowers.'
  ].join('\n'),
  'Cable Standing Chest Press': [
    'Set the arms of the machine at about chest height and stand with your back to it.',
    '1. Put one foot in front of the other and lean forward a little for balance.',
    '2. Bend your elbows to 90 degrees, with your upper arms level with the floor.',
    '3. Press both handles forward, chest up and shoulders back, then come back slowly.'
  ].join('\n'),
  'Cable Overhead Squat': [
    'Set the arms of the machine low.',
    '1. Stand with your feet hip width apart and hold the handles up with straight arms.',
    '2. Squat down with your arms still overhead and your back straight.',
    '3. Stand up again.'
  ].join('\n'),
  'Cable Single Leg Squat': [
    'Set the arms of the machine low.',
    '1. Stand on one leg and hold the handles overhead.',
    '2. Squat as far as you can keep your balance, with your core tight.',
    '3. Stand up again. Do all the reps, then switch legs.'
  ].join('\n'),
  'Cable Back and Shoulder Extension': [
    'Set the arms of the machine low.',
    '1. Bend forward at the hips with a straight back, the handles at your sides.',
    '2. Straighten up and raise the handles in front of you at the same time, until your hands are above eye level.',
    '3. Lower both together, slowly.'
  ].join('\n'),
  'Cable Lunge Adduction (fly)': [
    'Set the arms of the machine at about chest height and stand with your back to it.',
    '1. Hold the handles out to the sides, arms level with the floor and elbows slightly bent.',
    '2. Lunge forward while you bring your hands together in front of you.',
    '3. Come back slowly. Do all the reps, then lunge with the other leg.'
  ].join('\n'),
  'Cable Split Squat Press': [
    'Set the arms of the machine low.',
    '1. Stand with one foot in front of the other and the handles at your shoulders.',
    '2. Lower into a split squat.',
    '3. Stand up and press the handles overhead at the same time, then come back down slowly.'
  ].join('\n'),
  'Cable Rotation Flexion (wood chop)': [
    'Set an arm of the machine high. With it low, do the same upwards.',
    '1. Stand turned halfway to the machine, feet hip width apart, and hold the handle with straight arms.',
    '2. Pull it down and across your body while you turn your upper body with it.',
    '3. Come back slowly. Do all the reps, then switch sides.'
  ].join('\n'),
  'Cable Push Pull': [
    'Set both arms of the machine at about chest height and stand sideways between them.',
    '1. Hold one handle with a straight arm and the other with your elbow bent to 90 degrees.',
    '2. Keep your upper body still, and row with one arm while you press with the other.',
    '3. Come back slowly. Do all the reps, then face the other way.'
  ].join('\n')
}

/**
 * Write the muscle map into a database: the muscles (adding `parent_id` to the record if it's missing), each mapped
 * exercise's links (replacing the ones it had), and the descriptions. Running it again changes nothing.
 * @param {function(string): Promise<Array>} query - json-fs-query's query, configured for the database.
 * @param {function(*): string} quote - json-fs-query's quote.
 * @returns {Promise<{musclesAdded: string[], musclesUpdated: string[], exercisesLinked: number, links: number, unmapped: string[], missing: string[]}>}
 * unmapped: stored exercises with no entry in the map; missing: map entries with no stored exercise.
 */
export const applyMuscleMap = async (query, quote) => {
  const [{ definition }] = await query('describe muscles')
  if (!definition.some(field => field.name === 'parent_id')) await query('alter muscles add parent_id string optional')

  const report = { musclesAdded: [], musclesUpdated: [], exercisesLinked: 0, links: 0, unmapped: [], missing: [] }
  const [storedMuscles] = await query('read muscles')
  // Each muscle's id by key, as stored or as inserted below
  const muscleIds = new Map(storedMuscles.map(stored => [stored.key, stored._id]))
  for (const muscle of muscles) {
    const stored = storedMuscles.find(each => each.key === muscle.key)
    const parentId = muscle.parent ? muscleIds.get(muscle.parent) : undefined
    const values = [`name = ${quote(muscle.name)}`, `alias = ${quote(muscle.alias)}`]
    if (parentId) values.push(`parent_id = ${quote(parentId)}`)
    if (!stored) {
      const [[inserted]] = await query(`insert muscles values key = ${quote(muscle.key)}, ${values.join(', ')}, image = ''`)
      muscleIds.set(muscle.key, inserted._id)
      report.musclesAdded.push(muscle.name)
    } else if (stored.name !== muscle.name || (stored.alias ?? '') !== muscle.alias || stored.parent_id !== parentId) {
      await query(`update muscles set ${values.join(', ')} where _id = ${quote(stored._id)}`)
      report.musclesUpdated.push(stored.name === muscle.name ? muscle.name : `${stored.name} -> ${muscle.name}`)
    }
  }

  const [exercises] = await query('read exercises')
  const byKey = new Map(exercises.map(exercise => [nameKey(exercise.name), exercise]))
  const mapped = new Set()
  for (const [name, shares] of Object.entries(exerciseShares)) {
    const exercise = byKey.get(nameKey(name))
    if (!exercise) {
      report.missing.push(name)
      continue
    }
    mapped.add(nameKey(name))
    const exerciseId = quote(exercise._id)
    const sharesById = Object.fromEntries(Object.entries(shares).map(([key, rank]) => [muscleIds.get(key), rank]))
    const [current] = await query(`read exercise_muscle where exercise_id = ${exerciseId}`)
    const same = current.length === Object.keys(sharesById).length &&
      current.every(link => sharesById[link.muscle_id] === link.muscle_rank)
    if (!same) {
      if (current.length) await query(`delete exercise_muscle where exercise_id = ${exerciseId}`)
      const rows = Object.entries(sharesById).map(([muscleId, rank]) => `(exercise_id = ${exerciseId}, muscle_id = ${quote(muscleId)}, muscle_rank = ${rank})`)
      await query(`insert exercise_muscle values ${rows.join(', ')}`)
    }
    report.exercisesLinked++
    report.links += Object.keys(shares).length
    const description = exerciseDescriptions[name]
    if (description && exercise.description !== description) {
      await query(`update exercises set description = ${quote(description)} where _id = ${exerciseId}`)
    }
  }
  report.unmapped = exercises.filter(exercise => !mapped.has(nameKey(exercise.name))).map(exercise => exercise.name)

  // Equipment: add what's missing, never remove (the sheet import set the older exercises' equipment)
  report.equipmentAdded = []
  report.equipmentLinks = 0
  const [storedEquipment] = await query('read equipment')
  const equipmentIds = new Map(storedEquipment.map(stored => [stored.key, stored._id]))
  for (const item of equipment) {
    if (equipmentIds.has(item.key)) continue
    const [[inserted]] = await query(`insert equipment values key = ${quote(item.key)}, name = ${quote(item.name)}`)
    equipmentIds.set(item.key, inserted._id)
    report.equipmentAdded.push(item.name)
  }
  const [equipmentLinks] = await query('read exercise_equipment')
  for (const [name, needed] of Object.entries(exerciseEquipment)) {
    const exercise = byKey.get(nameKey(name))
    if (!exercise) continue
    const have = new Set(equipmentLinks.filter(link => link.exercise_id === exercise._id).map(link => link.equipment_id))
    const rows = needed.map(key => equipmentIds.get(key))
      .filter(id => !have.has(id))
      .map(id => `(exercise_id = ${quote(exercise._id)}, equipment_id = ${quote(id)})`)
    if (rows.length) await query(`insert exercise_equipment values ${rows.join(', ')}`)
    report.equipmentLinks += rows.length
  }
  return report
}
