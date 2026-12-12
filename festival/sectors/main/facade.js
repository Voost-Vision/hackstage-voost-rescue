import { ice, iris, rose } from './structure.js';

// Exercițiu · Reconstrucție 3D. Cote locale rotunjite din ajustarea A și B (NOTES.md).
// La triunghiul central y și z indică muchia de sus. Vârful coboară și se retrage.
export const fronton = { y: 22.1, z: -1.05, width: 10.8, drop: 7.2, retreat: 6 };

// În ordinea în care se văd din centru spre exterior, pe o singură aripă.
// Coordonatele sunt ale vârfurilor de pe fața vizibilă a îmbinărilor.
// Z crește spre culise. Fără o talpă vizibilă, cadrul se termină pe soclu sau pe acoperiș.
export const frames = [
  { x: 9.3,  y: 24.4, z: -0.6, accent: ice,  stop: 20.1, span: 6.9 },
  { x: 15.4, y: 22,   z: 2.7,  accent: iris, foot: [6.7, 3.4] },
  { x: 21.5, y: 28,   z: -0.8, accent: rose, foot: [4, 0] },
  { x: 27.6, y: 25.6, z: 2.7,  accent: ice,  stop: 5.6 },
  { x: 33.6, y: 20.7, z: 6.2,  accent: iris, foot: [7.1, 6.9] },
  { x: 39.8, y: 23.2, z: 3.4,  accent: rose, stop: 5.5 },
  { x: 46,   y: 18.4, z: 7,    accent: ice,  foot: [4.7, 7.7] },
];

export const halfSpan = 7.45;
export const setback = 5.8;
export const portraits = [
  { x: 21.5, y: 15.8, z: 7.1, width: 6.1, height: 10.8 },
  { x: 39.8, y: 14.2, z: 11.45, width: 4.4, height: 7.8 },
];
