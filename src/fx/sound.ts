import { BIRTH } from '../data/birthstones';
import { openOv, ovKind } from '../ui/overlay';
import { menuHTML } from '../ui/overlay-views';

/* Sound: every sound is made in code with the Web Audio API, so there are no audio files to download.
   It is off until the visitor turns it on, and the audio engine is only created after that click, because
   browsers only allow sound to start from a click or key press.

   The palette is small and quiet, like a jeweller's shop:
   - bell: a struck crystal (a few inharmonic partials that fade at different speeds); each stone has its own note
     on one pentatonic scale, so any two stones sound well together
   - tick: a tiny click of filtered noise, for choosing a filter, size or option
   - pair: two bell notes rising, for adding to the bag or saving
   - toggle: two short tones, up for on and down for off
   - air: a soft breath of filtered noise when a panel opens (rising) or closes (falling)
   Everything goes through one gentle compressor and a short room reverb that is also generated in code.
   On iPhone and iPad the page asks for an "ambient" audio session: sounds mix with the visitor's music and follow
   the silent switch. The engine pauses when the tab is hidden. */

const KEY = 'auro-sound';
export let snd = false;
try {
  snd = localStorage.getItem(KEY) === 'on';
} catch (e) {}

/* the pentatonic scale (A major) the stones are tuned to, in Hz */
const NOTE: Record<string, number> = {
  garnet: 554.37,
  moonstone: 493.88,
  amethyst: 659.25,
  morganite: 739.99,
  tourmaline: 739.99,
  ruby: 880,
  emerald: 987.77,
  peridot: 987.77,
  sapphire: 1108.73,
  tanzanite: 1108.73,
  diamond: 1318.51,
  citrine: 1318.51,
  aquamarine: 1479.98,
};
const BASE = 1318.51;

interface Engine {
  ac: AudioContext;
  bus: GainNode;
  wet: GainNode;
  noise: AudioBuffer;
}
let eng: Engine | null = null;
let voices = 0;
const last: Record<string, number> = {};

function engine(): Engine | null {
  if (eng) {
    if (eng.ac.state === 'suspended') eng.ac.resume().catch(() => {});
    return eng;
  }
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
    const ac = new (window.AudioContext || window.webkitAudioContext!)({ latencyHint: 'interactive' });
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.connect(ac.destination);
    const bus = ac.createGain();
    bus.gain.value = 0.7;
    bus.connect(comp);
    /* a small room: stereo noise that dies away over 1.6 s, darker towards the end */
    const len = Math.round(ac.sampleRate * 1.6),
      ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        lp += (Math.random() * 2 - 1 - lp) * (0.9 - 0.75 * k);
        d[i] = lp * Math.pow(1 - k, 3.2);
      }
    }
    const verb = ac.createConvolver();
    verb.buffer = ir;
    const wet = ac.createGain();
    wet.gain.value = 0.22;
    wet.connect(verb).connect(comp);
    const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
      nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    eng = { ac, bus, wet, noise };
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return eng;
  } catch (e) {
    return null;
  }
}

/* one place every sound starts from: off, too soon after the same sound, or too many at once means silence */
function begin(name: string, gap = 0.035): Engine | null {
  if (!snd) return null;
  const e = engine();
  if (!e) return null;
  const now = e.ac.currentTime;
  if (now - (last[name] ?? -1) < gap || voices > 10) return null;
  last[name] = now;
  return e;
}
function out(e: Engine, gain: number, send = 1): GainNode {
  const g = e.ac.createGain();
  g.gain.value = gain;
  g.connect(e.bus);
  if (send) g.connect(e.wet);
  return g;
}
function track(node: AudioScheduledSourceNode) {
  voices++;
  node.onended = () => voices--;
}

export function bell(freq = BASE, level = 1, at = 0) {
  const e = begin('bell' + Math.round(freq) + at, 0.03);
  if (!e) return;
  const t = e.ac.currentTime + at,
    o = out(e, 0.06 * level);
  [
    [1, 1],
    [2.76, 0.45],
    [5.4, 0.22],
    [8.93, 0.1],
  ].forEach(([r, g]) => {
    const osc = e.ac.createOscillator(),
      env = e.ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * r;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(g, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.5 / Math.pow(r, 0.35));
    osc.connect(env).connect(o);
    track(osc);
    osc.start(t);
    osc.stop(t + 1.7);
  });
}
/** The old name: a bell at a multiple of the base note. */
export const chime = (f = 1) => bell(BASE * f);

export function tick(bright = 1) {
  const e = begin('tick', 0.03);
  if (!e) return;
  const t = e.ac.currentTime,
    src = e.ac.createBufferSource(),
    bp = e.ac.createBiquadFilter(),
    env = e.ac.createGain();
  src.buffer = e.noise;
  bp.type = 'bandpass';
  bp.frequency.value = 3200 * bright;
  bp.Q.value = 6;
  env.gain.setValueAtTime(0.5, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  src
    .connect(bp)
    .connect(env)
    .connect(out(e, 0.35, 0));
  track(src);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.06);
}

export function pair(freq = 880) {
  if (!snd) return;
  bell(freq, 0.8, 0);
  bell(freq * 1.5, 0.7, 0.085);
}

export function toggle(on: boolean) {
  const e = begin('toggle', 0.06);
  if (!e) return;
  const t = e.ac.currentTime,
    o = out(e, 0.05, 0.5);
  (on ? [660, 990] : [990, 660]).forEach((f, i) => {
    const osc = e.ac.createOscillator(),
      env = e.ac.createGain(),
      s = t + i * 0.07;
    osc.type = 'triangle';
    osc.frequency.value = f;
    env.gain.setValueAtTime(0, s);
    env.gain.linearRampToValueAtTime(1, s + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
    osc.connect(env).connect(o);
    track(osc);
    osc.start(s);
    osc.stop(s + 0.2);
  });
}

export function air(rise: boolean) {
  const e = begin('air', 0.12);
  if (!e) return;
  const t = e.ac.currentTime,
    d = 0.32,
    src = e.ac.createBufferSource(),
    lp = e.ac.createBiquadFilter(),
    env = e.ac.createGain();
  src.buffer = e.noise;
  lp.type = 'lowpass';
  lp.Q.value = 0.8;
  lp.frequency.setValueAtTime(rise ? 500 : 2600, t);
  lp.frequency.exponentialRampToValueAtTime(rise ? 2600 : 420, t + d);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(0.22, t + d * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src
    .connect(lp)
    .connect(env)
    .connect(out(e, 0.5, 0.6));
  track(src);
  src.start(t, Math.random() * 0.4);
  src.stop(t + d + 0.02);
}

/** The note for a stone, or the base note. */
export const noteOf = (stone?: string) => (stone && NOTE[stone]) || BASE;

export function soundUI() {
  const b = document.getElementById('soundbtn');
  if (b) {
    b.setAttribute('aria-pressed', String(snd));
    b.setAttribute('aria-label', snd ? 'Turn sound off' : 'Turn sound on');
  }
}

/* which action makes which sound */
function play(b: HTMLElement) {
  const a = b.dataset.act!,
    v = b.dataset.v;
  switch (a) {
    case 'bmonth':
      return bell(noteOf(BIRTH[Number(v)]?.s));
    case 'stone':
    case 'gift':
      return bell(noteOf(v));
    case 'bs':
      return b.dataset.g === 'stone' ? bell(noteOf(v)) : tick();
    case 'add':
    case 'bsadd':
    case 'suite':
      return pair(880);
    case 'save':
      return b.getAttribute('aria-pressed') === 'true' ? tick(0.7) : pair(1108.73);
    case 'metal':
      return bell(BASE * 1.33, 0.7);
    case 'flt':
    case 'size':
    case 'bg':
    case 'sztab':
    case 'szpick':
    case 'step':
    case 'bq':
    case 'pq':
      return tick();
    case 'theme':
      return toggle(!document.body.classList.contains('dark'));
  }
}

export function setup() {
  document.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'sound') {
      snd = !snd;
      try {
        localStorage.setItem(KEY, snd ? 'on' : 'off');
      } catch (e) {}
      soundUI();
      if (snd) toggle(true);
      if (ovKind === 'menu') openOv('menu', menuHTML(), 'Menu');
      return;
    }
    play(b);
  });
  /* switches and selects */
  document.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    if (t.matches('input[type=checkbox]')) toggle(t.checked);
    else if (t.matches('select')) tick(0.85);
  });
  /* panels: the dialog gains or loses its open attribute however it was opened (invoker, script, Escape) */
  const ov = document.getElementById('ov');
  if (ov)
    new MutationObserver(() => air(ov.hasAttribute('open'))).observe(ov, {
      attributes: true,
      attributeFilter: ['open'],
    });
  document.addEventListener('visibilitychange', () => {
    if (!eng) return;
    if (document.hidden) eng.ac.suspend().catch(() => {});
    else if (snd) eng.ac.resume().catch(() => {});
  });
}
