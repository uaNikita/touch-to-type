// the two hands drawn over the keypad while the line is veiled, in the board's own pixels: 840
// wide, rows 60 apart, home-row key centres at y 145 and the space bar at x 250…590, y 240…290.
// every layout shares that geometry, so one drawing fits them all.
//
// one left hand is described and the right one is its reflection about x 387, where f and j meet
// — the rows are staggered, so that is left of the board's own middle. the outline is a single
// path of cubics, which is what lets the glass be one shape with one contour round it

import type { Key } from 'constants/languages/types';

type Point = [number, number];

interface Finger {
  // the centre of the rounded tip, which rests on the home key, and the knuckle it hangs from
  tip: Point;
  knuckle: Point;
  // its width at each end
  wt: number;
  wk: number;
}

interface Hand {
  // pinky to index
  fingers: [Finger, Finger, Finger, Finger];
  // how far down the skin between two neighbours reaches, and how deep its U dips
  webs: [number, number, number];
  webDepth: number;
  // only the tip end of the thumb is drawn as a finger: the rest of it is the palm's
  thumb: Finger;
  // where the index finger's inner side turns into the web with the thumb
  thumbWebY: number;
  wristOuter: Point;
  wristInner: Point;
}

const MIRROR = 774;

export const HOME_Y = 145;

// a typist's hand from above, slimmed — a finger is about half a key wide rather than the whole
// of one, which is what a real hand at this scale would be. nothing in it says whose hand it is:
// a middling palm, a moderate taper, smooth joints, no nails. the knuckle line is an arch with the
// middle finger furthest forward, the knuckles fan a little narrower than the tips, and the wrist
// sits out to the left, because that is where a forearm comes from. the thumb lies nearly flat
// along the space bar, pointing in towards the other one
const HAND: Hand = {
  fingers: [
    { tip: [126, 143], knuckle: [140, 256], wt: 22, wk: 27 },
    { tip: [184, 138], knuckle: [189, 250], wt: 25, wk: 30 },
    { tip: [242, 136], knuckle: [239, 246], wt: 26, wk: 31 },
    { tip: [300, 139], knuckle: [288, 250], wt: 26, wk: 31 },
  ],
  webs: [226, 219, 221],
  webDepth: 6,
  thumb: { tip: [364, 268], knuckle: [290, 282], wt: 24, wk: 30 },
  thumbWebY: 242,
  wristOuter: [134, 420],
  wristInner: [288, 420],
};

const add = (p: Point, v: Point, k = 1): Point => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (p: Point, q: Point, t: number): Point => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
];

// the finger's axis, tip to knuckle, and the normal pointing to its left as drawn
const frame = (f: Finger) => {
  const len = Math.hypot(f.knuckle[0] - f.tip[0], f.knuckle[1] - f.tip[1]);
  const u: Point = [(f.knuckle[0] - f.tip[0]) / len, (f.knuckle[1] - f.tip[1]) / len];
  return { len, u, n: [-u[1], u[0]] as Point };
};

// a point on a finger's left (1) or right (-1) edge at height y
const sideAt = (f: Finger, y: number, side: 1 | -1) => {
  const { len, u, n } = frame(f);
  const t = (y - f.tip[1]) / (u[1] * len);
  return add(add(f.tip, u, t * len), n, side * (f.wt + (f.wk - f.wt) * t) / 2);
};

// controls for an edge that swells a hair at the middle joint. that, and a tip a little longer
// than round, is what keeps a slim finger from reading as a stick
const swell = (p: Point, q: Point, f: Finger, side: 1 | -1): [Point, Point] => {
  const { n } = frame(f);
  return [add(lerp(p, q, 1 / 3), n, side * 1.2), add(lerp(p, q, 2 / 3), n, side * 1.2)];
};

type Draw = (p: Point) => string;

// over the tip from the left edge to the right one
const over = (f: Finger, at: Draw) => {
  const { u, n } = frame(f);
  const r = f.wt / 2;
  const a = add(f.tip, n, r), b = add(f.tip, n, -r);
  const apex = add(f.tip, u, -r * 1.18);
  const cap = `C ${at(add(a, u, -r * 0.56))} ${at(add(apex, n, r * 0.6))} ${at(apex)} `
    + `C ${at(add(apex, n, -r * 0.6))} ${at(add(b, u, -r * 0.56))} ${at(b)} `;
  return { a, b, cap };
};

const outline = (h: Hand, at: Draw) => {
  const [pinky, , , index] = h.fingers;

  // up from the wrist past the heel of the hand, arriving along the pinky's own line so the
  // finger runs on out of the palm without a corner
  const pinkyOuter = sideAt(pinky, pinky.knuckle[1], 1);
  let d = `M ${at(h.wristOuter)} `
    + `C ${at([h.wristOuter[0] - 20, h.wristOuter[1] - 64])} ${at(add(pinkyOuter, frame(pinky).u, 44))} ${at(pinkyOuter)} `;

  h.fingers.forEach((f, i) => {
    const from = sideAt(f, i === 0 ? pinky.knuckle[1] : h.webs[i - 1], 1);
    const { a, b, cap } = over(f, at);
    const [c1, c2] = swell(from, a, f, 1);
    d += `C ${at(c1)} ${at(c2)} ${at(a)} ${cap}`;

    const to = sideAt(f, i < 3 ? h.webs[i] : h.thumbWebY, -1);
    const [c3, c4] = swell(b, to, f, -1);
    d += `C ${at(c3)} ${at(c4)} ${at(to)} `;

    if (i < 3) {
      const next = sideAt(h.fingers[i + 1], h.webs[i], 1);
      d += `C ${at(add(to, [0, h.webDepth]))} ${at(add(next, [0, h.webDepth]))} ${at(next)} `;
    }
  });

  // the thumb is a wedge rather than a fifth finger: a shallow web off the index finger, an
  // upper edge running out nearly level to the tip, and the ball of the thumb sweeping back
  // down to the wrist
  const t = h.thumb;
  const v = add([0, 0], frame(t).u, -1);
  const indexInner = sideAt(index, h.thumbWebY, -1);
  const webLow: Point = [indexInner[0] + 9, indexInner[1] + 14];
  const { a, b, cap } = over(t, at);
  const ball: Point = [b[0] - 52, b[1] + 26];

  d += `C ${at(add(indexInner, frame(index).u, 8))} ${at([webLow[0] - 6, webLow[1] - 2])} ${at(webLow)} `;
  d += `C ${at([webLow[0] + 10, webLow[1] + 3])} ${at(add(a, v, -16))} ${at(a)} ${cap}`;
  d += `C ${at(add(b, v, -22))} ${at([ball[0] + 18, ball[1] - 6])} ${at(ball)} `;
  d += `C ${at([ball[0] - 10, ball[1] + 12])} ${at([h.wristInner[0] + 2, h.wristInner[1] - 56])} ${at(h.wristInner)} Z`;

  return d;
};

// a knuckle is a short arc across the finger just below the web, rising towards the tip — the
// one mark inside the glass, so the hand has a back to it rather than being a cutout
const knuckles = (h: Hand, at: Draw) => h.fingers.map((f, i) => {
  const below = i === 0 ? h.webs[0] : i === 3 ? h.webs[2] : Math.max(h.webs[i - 1], h.webs[i]);
  const l = sideAt(f, below + 13, 1), r = sideAt(f, below + 13, -1);
  const p = lerp(l, r, 0.22), q = lerp(l, r, 0.78);
  return `M ${at(p)} Q ${at(add(lerp(p, q, 0.5), frame(f).u, -4))} ${at(q)}`;
}).join(' ');

const left: Draw = p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const right: Draw = p => left([MIRROR - p[0], p[1]]);

export const HANDS = `${outline(HAND, left)} ${outline(HAND, right)}`;
export const KNUCKLES = `${knuckles(HAND, left)} ${knuckles(HAND, right)}`;

// the index fingertips, on the two keys a real board puts a ridge on
const [, , , index] = HAND.fingers;

export const RIDGES = [index.tip[0], MIRROR - index.tip[0]];

// the eight keys the fingertips rest on, by their place after Caps — not by name, so a layout
// needs nothing of its own here, and not by `row`, which english leaves off `;`. a s d f · j k l ;
// on english, ф ы в а · о л д ж on both russian ones
const HOME = [1, 2, 3, 4, 7, 8, 9, 10];

// the two of those a real board marks with a small bump, under the index fingers: f and j on
// english, а and о on russian
const BUMPS = [4, 7];

const afterCaps = (keys: Key[], places: number[]) => {
  const caps = keys.findIndex(key => key.id === 'Caps');

  return places.map(place => keys[caps + place]?.id);
};

export const homeIds = (keys: Key[]) => afterCaps(keys, HOME);

export const bumpIds = (keys: Key[]) => afterCaps(keys, BUMPS);
