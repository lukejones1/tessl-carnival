/**
 * The midway's sound effects, made on the fly with Web Audio so there are no
 * sound files to load.
 */

let audio: AudioContext | undefined;

/** A short, sharp pop, like a balloon bursting. Silent where audio isn't available. */
export function playPop() {
  try {
    // Browsers only let audio start after a tap, so make the context on the first one.
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const now = audio.currentTime;

    // A burst of noise that dies away fast is most of a pop.
    const length = Math.floor(audio.sampleRate * 0.12);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200 + Math.random() * 600;
    filter.Q.value = 0.8;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter).connect(gain).connect(audio.destination);
    noise.start(now);
  } catch {
    // No audio here; the pop still shows.
  }
}
