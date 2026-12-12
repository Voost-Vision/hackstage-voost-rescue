// Grila ansamblului din geo.js. Perechi [Z, X] în metri, în ordinea secțiunilor.
// La sud apare și X al marginii superioare a plajei, la cota promenadei.
const headlands = [
  [-5600, 1300], [-2900, 840], [-2400, 570], [-2010, 445], [-1740, 423],
  [-1580, 437], [-1390, 490], [-1210, 615], [-1000, 671], [-800, 702],
  [-590, 737], [-500, 717], [-400, 664], [-340, 606], [-240, 579], [-200, 568],
  [-80, 532], [0, 525], [110, 491], [200, 482], [266, 463], [311, 438],
  [400, 380], [470, 322], [545, 308], [638, 273], [740, 243], [840, 246],
  [990, 235], [1110, 234], [1300, 267], [1490, 290]
]
const south = [
  [1490, 290, 225], [1600, 295, 226], [1700, 333, 237], [1800, 391, 259],
  [1850, 430, 276], [1920, 441, 298], [1980, 455, 311], [2040, 467, 318],
  [2060, 480, 321], [2100, 508, 337], [2180, 549, 379], [2300, 587, 452],
  [2400, 628, 517], [2500, 671, 596], [2600, 709, 638], [2670, 741, 675],
  [2720, 726, 661], [2800, 663, 598], [2900, 614, 549], [3000, 595, 530],
  [3100, 587, 522], [3230, 604, 539], [3360, 618, 553], [3480, 610, 545],
  [3600, 653, 588], [3700, 699, 634], [3800, 817, 752], [3900, 884, 819],
  [4200, 1100, 1035], [4400, 1230, 1165], [4500, 1225, 1160], [4600, 1225, 1160],
  [4800, 1240, 1175], [5000, 1210, 1145], [5600, 1350, 1285]
]

// [Z, mal vestic, mal estic]. Deschiderea canalului e între două secțiuni.
export const lagoon = [
  [1900, 201, 202], [1920, 158, 238], [1950, 129, 254], [1980, 112, 262],
  [2010, 101, 271], [2040, 95, 275], [2060, 85, 275], [2090, 77, 255],
  [2120, 54, 233], [2160, 37, 220], [2200, 23, 205], [2240, 10, 178],
  [2270, 4, 143], [2310, -4, 116], [2350, -3, 104], [2390, 20, 85], [2400, 56, 57]
]
export const channel = [2040, 2060]
export const seaLevel = -7

export function section(profile, z, column = 1) {
  const i = profile.findIndex(p => p[0] >= z)
  if (i < 0) return profile.at(-1)[column]
  if (!i) return profile[0][column]
  const a = profile[i - 1], b = profile[i]
  return a[column] + (b[column] - a[column]) * (z - a[0]) / (b[0] - a[0])
}

export function coast(z) {
  if (z >= 1490) return section(south, z)
  const ripple = 3.6 * Math.sin(z / 18) + .92 * Math.sin(z / 9.8)
  return section(headlands, z) + ripple * Math.min(1, (1490 - z) / 100)
}

export const lip = z => z < 1490 ? coast(z) - 65 : section(south, z, 2)
export const rows = [...new Set([
  -5600, -4200, -3400, -2900, -2450, -2120, -1950, -1820, -1710, -1620, -1540,
  ...Array.from({length: 26}, (_, i) => -1500 + 36 * i),
  ...Array.from({length: 121}, (_, i) => -590 + i * 10),
  ...Array.from({length: 24}, (_, i) => 646 + 36 * i),
  ...south.map(row => row[0]), ...lagoon.map(row => row[0]),
  ...Array.from({length: 21}, (_, i) => 1550 + i * 50),
  ...Array.from({length: 24}, (_, i) => 2620 + i * 44)
])].sort((a, b) => a - b)
