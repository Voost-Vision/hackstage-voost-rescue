// Distanța între două sprijiniri ale aceluiași picior, în metri la scara 1.
const cycles = [1.32, 1.42, 1.28, 1.38, 1.34, 1.44]

export function strideLength(style) {
  return cycles[style - 24]
}

// Un ciclu are opt posturi. În primele patru intervale talpa recuperează
// exact avansul trunchiului. La revenire se ridică întâi călcâiul.
const travel = [1, 0.5, 0, -0.5, -1, -0.91, -0.17, 0.69]
const rise = [0, 0, 0, 0, 0, 0.095, 0.115, 0.053]
const pitch = [0, 0, 0, 0, 0, -0.43, -0.23, 0.16]

export function footPose(style, frame, side) {
  if (style < 24) {
    return {x: side * (0.124 + style % 3 * 0.019), z: side * (0.03 + style % 4 * 0.018), y: 0, tilt: 0}
  }
  const i = (frame + (side > 0 ? 6 : 2)) % 8
  return {x: side * (0.085 + style % 3 * 0.006), z: travel[i] * strideLength(style) / 4, y: rise[i], tilt: pitch[i]}
}
