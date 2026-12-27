const T_VALUES = [
  0, 12.7062, 4.30265, 3.18245, 2.77645, 2.57058, 2.44691, 2.36462, 2.306, 2.26216, 2.22814,
  2.20099, 2.17881, 2.16037, 2.14479, 2.13145, 2.11991, 2.10982, 2.10092, 2.09302, 2.08596, 2.07961,
  2.07387, 2.06866, 2.0639, 2.05954, 2.05553, 2.05183, 2.04841, 2.04523, 2.04227,
];
const NORMAL_95 = 1.959963985;

// t de Student bilateral al 95 %. Sobre 30 grados usa una expansión en 1/v.
export function critical(freedom) {
  if (freedom <= 30) return T_VALUES[freedom];
  const z = NORMAL_95;
  const first = (z ** 3 + z) / (4 * freedom);
  const second = (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * freedom ** 2);
  const third = (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * freedom ** 3);
  return z + first + second + third;
}

// Método de Welford: media y dispersión en una sola pasada.
export function createSummary() {
  let count = 0;
  let mean = 0;
  let squares = 0;
  return {
    add(value) {
      count++;
      const difference = value - mean;
      mean += difference / count;
      squares += difference * (value - mean);
      return mean;
    },
    result() {
      const sd = Math.sqrt(squares / (count - 1));
      const margin = (critical(count - 1) * sd) / Math.sqrt(count);
      return { mean, sd, margin };
    },
  };
}
