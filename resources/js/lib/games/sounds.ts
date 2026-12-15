/*
 * Short sounds of the card tables, made by the browser (Web Audio): no files to download. Browsers only
 * allow sound after a touch or a key, so a sound before that is simply lost.
 */
export type SoundName = 'deal' | 'card' | 'turn' | 'call' | 'answer' | 'hurry' | 'message' | 'win' | 'lose';

type Note = { at: number; hz: number; length: number; type?: OscillatorType; gain?: number };

const NOTES: Record<Exclude<SoundName, 'deal' | 'card'>, readonly Note[]> = {
    turn: [{ at: 0, hz: 587, length: 0.12 }, { at: 0.1, hz: 784, length: 0.18 }],
    call: [{ at: 0, hz: 220, length: 0.16, type: 'triangle' }, { at: 0.12, hz: 330, length: 0.3, type: 'triangle' }],
    answer: [{ at: 0, hz: 392, length: 0.14, type: 'triangle' }],
    hurry: [{ at: 0, hz: 880, length: 0.08 }, { at: 0.18, hz: 880, length: 0.08 }],
    message: [{ at: 0, hz: 660, length: 0.09, gain: 0.6 }],
    win: [523, 659, 784, 1047].map((hz, i) => ({ at: i * 0.13, hz, length: 0.28, type: 'triangle' as const })),
    lose: [392, 349, 294].map((hz, i) => ({ at: i * 0.18, hz, length: 0.32, type: 'triangle' as const })),
};

let context: AudioContext | null = null;

function audio(): AudioContext | null {
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return null;
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    return context;
}

function tone(output: AudioContext, volume: number, { at, hz, length, type = 'sine', gain = 1 }: Note) {
    const start = output.currentTime + at;
    const oscillator = output.createOscillator();
    const level = output.createGain();
    oscillator.type = type;
    oscillator.frequency.value = hz;
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * volume * gain), start + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(level).connect(output.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
}

/** Paper on the table: a very short filtered noise. */
function paper(output: AudioContext, volume: number, at = 0) {
    const length = Math.floor(output.sampleRate * 0.07);
    const buffer = output.createBuffer(1, length, output.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const source = output.createBufferSource();
    const filter = output.createBiquadFilter();
    const level = output.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    level.gain.value = 0.7 * volume;
    source.connect(filter).connect(level).connect(output.destination);
    source.start(output.currentTime + at);
}

export function playSound(name: SoundName, volume: number): void {
    if (volume <= 0) return;
    const output = audio();
    if (!output) return;
    if (name === 'card') return paper(output, volume);
    if (name === 'deal') return [0, 0.11, 0.22].forEach(at => paper(output, volume, at));
    NOTES[name].forEach(note => tone(output, volume, note));
}
