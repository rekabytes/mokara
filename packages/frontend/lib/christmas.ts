/** The theme takes itself down once January 1 is over in Malaysia. One fixed
 * moment, so the server and every browser agree on what to draw. */
const ENDS = Date.parse("2027-01-02T00:00:00+08:00");

export const isChristmas = (now = Date.now()) => now < ENDS;

/** One bulb per task while they fit, lit when the task is done. With more tasks
 * than bulbs the lit share follows the finished share, and only a finished
 * board lights them all. */
export function taskBulbs(total: number, done: number, width: number) {
  const count = Math.min(total, 24, Math.max(1, Math.floor(width / 22)));
  if (done >= total) return { count, lit: count };
  if (done <= 0) return { count, lit: 0 };
  const lit = Math.floor((done / total) * count);
  return { count, lit: Math.min(count - 1, Math.max(1, lit)) };
}
