import { Easing, interpolate, spring } from 'remotion';

// the console's motion curve
export const EASE = Easing.bezier(0.32, 0.72, 0, 1);

// interpolate with both ends clamped and the console's ease by default
export const tween = (frame: number, input: [number, number], output: [number, number], easing: (t: number) => number = EASE): number =>
  interpolate(frame, input, output, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });

// 0 → 1 spring that starts at `start`
export const pop = (frame: number, fps: number, start: number, damping = 14): number =>
  spring({ frame: frame - start, fps, config: { damping, stiffness: 170, mass: 0.8 } });

// the visible part of a string typed from `start` at `cps` characters a second
export const typed = (text: string, frame: number, start: number, fps: number, cps = 28): string =>
  text.slice(0, Math.max(0, Math.floor(((frame - start) / fps) * cps)));

// a 0 → 1 → 0 press curve over `len` frames, for buttons and keycaps
export const press = (frame: number, at: number, len = 8): number =>
  frame < at || frame > at + len ? 0 : Math.sin(((frame - at) / len) * Math.PI);

// a short glow after a value changes, 1 at `at` fading to 0
export const flash = (frame: number, at: number, len = 18): number => (frame < at ? 0 : tween(frame, [at, at + len], [1, 0]));

// picks the value whose frame has been reached: at(frame, [[0, 1], [120, 2]]) → 2 after 120
export const at = <T,>(frame: number, keys: Array<[number, T]>): T => {
  let value = keys[0][1];
  for (const [at, v] of keys) if (frame >= at) value = v;
  return value;
};

// 0 → 1 over `len` frames from `inStart`, then 1 → 0 over `outLen` frames ending at `outEnd`
export const span = (frame: number, inStart: number, outEnd: number, len: number, outLen = len): number =>
  Math.min(tween(frame, [inStart, inStart + len], [0, 1]), tween(frame, [outEnd - outLen, outEnd], [1, 0]));

// springs in at `start` and fades out over `fadeLen` frames ending at `end`, for key presses and menus
export const popInOut = (frame: number, fps: number, start: number, end: number, damping = 18, fadeLen = 8): number =>
  Math.min(pop(frame, fps, start, damping), tween(frame, [end - fadeLen, end], [1, 0]));

// a text caret's on/off phase
export const blink = (frame: number, period = 16): boolean => Math.floor(frame / period) % 2 === 0;

// fades the edges of a looping scene to the background so the loop seam is invisible
export const loopFade = (frame: number, duration: number, inLen = 8, outLen = 14): number => span(frame, 0, duration - 1, inLen, outLen);
