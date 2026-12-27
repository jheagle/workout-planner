/** Two short beeps: when each starts, in seconds, and how high it is. */
const BEEPS = [{ at: 0, pitch: 660 }, { at: 0.25, pitch: 880 }]
const BEEP_LENGTH = 0.18
const VIBRATION = [200, 100, 200]

/** After this many milliseconds, a sound would only be confusing. */
export const TOO_LATE = 2000

let audio: AudioContext | undefined

/**
 * Get the sound ready. Browsers only allow one after a tap, so this has to be called in one, before the rest is over.
 */
export const prepareRestSound = (): void => {
  if (audio || !('AudioContext' in window)) return
  // On an iPhone: play along with someone's music instead of stopping it, and stay quiet with the silent switch on
  if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = 'ambient'
  audio = new AudioContext()
}

/** Make the sound, and vibrate on phones that let a web app do that (not iPhones). */
export const playRestSound = async (): Promise<void> => {
  if ('vibrate' in navigator) navigator.vibrate(VIBRATION)
  if (!audio) return
  const asked = Date.now()
  try {
    // A phone pauses it when the app was away, and during a call
    await audio.resume()
    if (Date.now() - asked > TOO_LATE) return
    for (const { at, pitch } of BEEPS) {
      const start = audio.currentTime + at
      const [tone, volume] = [audio.createOscillator(), audio.createGain()]
      tone.frequency.value = pitch
      // Fades in and out, or it clicks
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(0.4, start + 0.02)
      volume.gain.linearRampToValueAtTime(0, start + BEEP_LENGTH)
      tone.connect(volume).connect(audio.destination)
      tone.start(start)
      tone.stop(start + BEEP_LENGTH)
    }
  } catch {
    // No sound: the bar still says the rest is over
  }
}
