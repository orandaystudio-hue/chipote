// Medidas del muñeco: posición de reposo (pies en y=0), forma, masa y unión con su parte padre.
export const PARTS = {
  torso:  { pos: [0, .84, 0], hh: .15, r: .25, m: 6 },
  head:   { pos: [0, 1.42, 0], ball: .27, m: 1.4, parent: 'torso', a: [0, .36, 0], b: [0, -.22, 0] },
  armL:   { pos: [.33, .92, 0], hh: .1, r: .085, m: .7, parent: 'torso', a: [.31, .2, 0], b: [0, .12, 0] },
  armR:   { pos: [-.33, .92, 0], hh: .1, r: .085, m: .7, parent: 'torso', a: [-.31, .2, 0], b: [0, .12, 0] },
  handL:  { pos: [.33, .67, 0], hh: .08, r: .09, m: .7, parent: 'armL', a: [0, -.13, 0], b: [0, .12, 0], tip: .14 },
  handR:  { pos: [-.33, .67, 0], hh: .08, r: .09, m: .7, parent: 'armR', a: [0, -.13, 0], b: [0, .12, 0], tip: .14 },
  legL:   { pos: [.13, .44, 0], hh: .07, r: .11, m: 1, parent: 'torso', a: [.13, -.3, 0], b: [0, .1, 0] },
  legR:   { pos: [-.13, .44, 0], hh: .07, r: .11, m: 1, parent: 'torso', a: [-.13, -.3, 0], b: [0, .1, 0] },
  footL:  { pos: [.13, .24, 0], hh: .06, r: .1, m: 1, parent: 'legL', a: [0, -.1, 0], b: [0, .1, 0] },
  footR:  { pos: [-.13, .24, 0], hh: .06, r: .1, m: 1, parent: 'legR', a: [0, -.1, 0], b: [0, .1, 0] },
};
export const PART_NAMES = Object.keys(PARTS);
