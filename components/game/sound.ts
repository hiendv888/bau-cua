// Implements: FR-UI-007 — âm thanh sinh bằng Web Audio (không tải file): lắc, chip, lật, thắng, thua.
// Chỉ chạy sau tương tác đầu tiên của người dùng (chính sách autoplay); bật/tắt lưu localStorage.
const KEY = "bau-cua:sound";
let ctx: AudioContext | null = null;

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // localStorage bị chặn (chế độ riêng tư) — bỏ qua, mặc định bật.
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.15): void {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + dur + 0.02);
}

function noise(start: number, dur: number, freq: number, gain = 0.25): void {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 3;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + start);
}

export const sound = {
  /** Xóc bát: chuỗi tiếng lạch cạch. */
  shake(): void {
    for (let i = 0; i < 9; i++) noise(i * 0.14, 0.07, 1800 + (i % 3) * 500, 0.3);
  },
  chip(): void {
    tone(2100, 0, 0.06, "triangle", 0.12);
    tone(2900, 0.03, 0.08, "triangle", 0.08);
  },
  flip(): void {
    noise(0, 0.05, 900, 0.35);
    tone(520, 0, 0.08, "square", 0.04);
  },
  win(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.25, "triangle", 0.14));
  },
  lose(): void {
    tone(330, 0, 0.18, "sine", 0.12);
    tone(247, 0.16, 0.3, "sine", 0.1);
  },
  roundStart(): void {
    tone(784, 0, 0.12, "triangle", 0.1);
    tone(988, 0.1, 0.16, "triangle", 0.1);
  },
};
