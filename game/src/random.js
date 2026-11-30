// A small seeded random number generator (a 32-bit xorshift with a Weyl
// counter mixed in): the same seed gives the same world, which is what makes
// the screenshot scenes repeatable. Written from the algorithm's shape, not
// from any other file.

export function createRandom(seed) {
  let x = (seed >>> 0) || 0x9e3779b9;
  let w = 0;
  return function random() {
    w = (w + 0x9e3779b9) >>> 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    const mixed = (x + w) >>> 0;
    return mixed / 4294967296;
  };
}

/** An integer in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one element of an array from the seeded stream. */
export function randomPick(random, array) {
  return array[Math.floor(random() * array.length)];
}
