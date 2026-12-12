// Exercițiu · Reconstrucție 3D. Citiri proprii, în pixeli la 1920 × 1080.
// Originea în stânga sus. null = nereținut (mascat, nesigur sau în afara cadrului).
// Sus și jos: vârfurile argintii, perechi stânga/dreapta dinspre centru.
// Centru: stânga sus, dreapta sus, vârf. Ecrane: interior S/D, exterior S/D,
// fiecare din stânga sus în sens orar. Surse, timpi și limite în NOTES.md.
export const views = [
  {
    id: 'A', video: '4gDg8gowJhg', second: 1, start: [0, 0.38, 1200],
    joints: [
      [733, 587], [1082, 584],
      [633, 648], [1196, 645],
      [515, 526], [1311, 516],
      [428, 588], [1419, 577],
      [336, 690], [1526, 685],
      [209, 636], [1659, 624],
      [121, 735], [1768, 730],
      [600, 940], [1216, 945],
      [443, 996], [1364, 1004],
      [285, 939], [1570, 947],
      [55, 991], [1834, 1007],
    ],
    triangle: [[801, 625], [1006, 623], [910, 785]],
    screens: [
      [503, 685], [607, 685], [586, 878], [473, 878],
      [1238, 681], [1347, 681], [1372, 881], [1255, 881],
      [235, 756], [306, 756], [281, 891], [206, 891],
      [1570, 752], [1652, 752], [1681, 896], [1597, 896],
    ],
  },
  {
    id: 'B', video: 'IkKoHxB7r_s', second: 3486, start: [0.5, 0.15, 1700],
    joints: [
      [761, 215], [1158, 274],
      [582, 276], [1228, 359],
      [445, 72], [1368, 230],
      [253, 142], [1416, 316],
      [60, 282], [1461, 434],
      null, [1578, 390],
      null, [1610, 495],
      [571, 674], [1233, 685],
      [415, 747], null,
      [37, 664], [1466, 683],
      null, null,
    ],
    triangle: [[858, 281], [1091, 311], [917, 493]],
    screens: [
      [318, 301], [477, 317], [467, 585], [305, 583],
      [1236, 400], [1325, 418], null, [1239, 615],
      null, null, null, null,
      null, [1507, 504], [1511, 635], null,
    ],
  },
  {
    id: 'C', video: 'TKJXqHVnx-w', second: 15, start: [0.4, 0.32, 1600],
    joints: [
      [915, 521], [1296, 570],
      [741, 581], [1367, 655],
      [615, 392], [1499, 520],
      [439, 458], [1552, 604],
      [261, 587], [1606, 720],
      [95, 484], [1722, 674],
      null, [1767, 779],
      [725, 964], [1383, 978],
      null, null,
      [219, 945], [1627, 975],
      null, null,
    ],
    triangle: [[1004, 582], [1227, 607], [1063, 787]],
    screens: [
      [492, 606], [640, 621], [627, 883], [471, 875],
      [1375, 695], null, null, null,
      null, null, null, null,
      null, [1658, 793], [1672, 928], null,
    ],
  },
  {
    id: 'D', video: 'TKJXqHVnx-w', second: 170, start: [0.2, 0.19, 2200],
    joints: [
      [440, 132], [1113, 184],
      [201, 241], [1281, 310],
      null, [1510, 94],
      null, [1647, 216],
      null, [1772, 409],
      null, null,
      null, null,
      [173, 811], [1290, 818],
      null, [1536, 904],
      null, [1790, 822],
      null, null,
    ],
    triangle: [[588, 221], [977, 244], [760, 535]],
    screens: [
      null, null, null, null,
      [1318, 375], null, null, null,
      null, null, null, null,
      null, null, null, null,
    ],
  },
  {
    id: 'E', video: '4gDg8gowJhg', second: 140, start: [0, 0.36, 1100],
    joints: [
      [638, 185], [1300, 174],
      [458, 325], [1481, 301],
      null, null,
      [173, 265], [1746, 235],
      [72, 447], [1848, 402],
      null, null,
      null, null,
      [424, 839], [1545, 805],
      null, null,
      [39, 808], null,
      null, null,
    ],
    triangle: [[772, 230], [1174, 224], [981, 561]],
    screens: [
      null, [420, 419], [400, 745], null,
      [1516, 392], null, [1725, 700], null,
      null, null, null, null,
      null, null, null, null,
    ],
  },
];

// Secțiune orizontală la Y = 770. Abscisele celor patru margini din fiecare pereche.
export const night = {
  video: 'rlAFP37pL3Q', second: 59,
  inner: [543, 642, 1224, 1331],
  outer: [311, 381, 1522, 1602],
};
