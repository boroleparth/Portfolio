// Moves the whole car: out of the garage, along the pit lane, and back to its marks.
// The path is straight, then a quarter turn, then straight down the lane.
const STRAIGHT = 2.3, R = 3.2, TURN = R * Math.PI / 2, LANE = STRAIGHT + R, FAR = 8.5;
export const LENGTH = STRAIGHT + TURN + FAR, GRIP = 0.362; // GRIP is the tyre radius
export const easeIn = u => u * u * u, easeOut = u => 1 - (1 - u) ** 3, ease = u => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

export function makeDrive({ car, parts, shade }) {
  let rolled = 0; // metres, for turning the wheels
  const pose = (x, z, yaw, steer = 0, metres = 0) => {
    car.position.set(x, 0, z); car.rotation.y = yaw; car.visible = true;
    shade.position.x = x; shade.position.z = z; shade.rotation.z = yaw;
    rolled += metres; parts.steering.rotation.x = -steer * 2.6;
    for (const k of ['fl', 'rl', 'fr', 'rr']) {
      const g = parts[k], flip = k[1] === 'r';
      g.rotation.set(0, (flip ? Math.PI : 0) + (k[0] === 'f' ? steer : 0), (flip ? 1 : -1) * rolled / GRIP);
    }
  };
  let at = 0;
  return {
    // d metres along the way out: 0 is on the marks, LENGTH is out of sight.
    along(d) {
      const step = d - at; at = d;
      if (d < STRAIGHT) return pose(d, 0, 0, 0, step);
      const a = Math.min((d - STRAIGHT) / R, Math.PI / 2), on = Math.max(0, d - STRAIGHT - TURN);
      pose(STRAIGHT + R * Math.sin(a), -(R - R * Math.cos(a)) - on, a, a < Math.PI / 2 ? 0.34 * Math.sin(Math.min(1, a * 2) * Math.PI / 2) : 0, step);
    },
    // In the pit lane, square to the garage; z runs from +12 (arriving) to -12 (gone).
    lane(z) { const step = at - z; at = z; pose(LANE, z, Math.PI / 2, 0, Math.abs(step) < 5 ? step : 0); },
    from(d) { at = d; },
    hide() { car.visible = false; },
    home() { at = rolled = 0; pose(0, 0, 0); },
  };
}
