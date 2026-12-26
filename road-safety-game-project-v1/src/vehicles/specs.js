// Handling values for the two player vehicles. Tune here.
export const SPECS = {
  lmv: {
    name: 'Car (LMV)', mass: 1000, boxes: [[.8, .32, 1.86, 0, .14, 0], [.62, .27, .95, 0, .7, -.3]],
    wheels: [[.7, 1.2], [-.7, 1.2], [.7, -1.2], [-.7, -1.2]], radius: .3, rest: .38, spring: 30000, damper: 3000, attach: .1,
    gears: [3.5, 2.05, 1.38, 1.02, .82], reverse: 3.3, final: 4.1, torque: 1, frontDrive: true,
    steer: .6, corner: 7.5, wheelbase: 2.4, brakeF: 4300, brakeR: 2300, hand: 5200, drag: .42, roll: 90, halfW: .82, halfL: 1.88, eye: [-.36, .75, -.42], gap: 1,
  },
  bike: {
    name: 'Two-wheeler', two: true, mass: 215, boxes: [[.3, .5, .95, 0, .18, 0]],
    wheels: [[0, .65], [0, -.65]], radius: .3, rest: .38, spring: 13000, damper: 1500, attach: .1,
    gears: [3.3, 2.05, 1.45, 1.12, .92], reverse: 1.1, final: 8.6, torque: .115, frontDrive: false,
    steer: .55, corner: 5.2, wheelbase: 1.3, brakeF: 1150, brakeR: 750, hand: 900, drag: .3, roll: 18, halfW: .36, halfL: 1.0, eye: [0, 1.02, -.12], gap: 1,
  },
};
