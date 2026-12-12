// Control opțional cu aceeași conversie ca în festival/SURSE.md.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import proj4 from "proj4";
import {bearing, coordinates, referenceLength} from "../../festival/geo.js";

assert.equal(proj4.version, "2.19.10");
const stereo70 = "+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000 " +
  "+ellps=krass +towgs84=2.329,-147.042,-92.08,0.309,-0.325,-0.497,5.69 +units=m +no_defs +type=crs";
const {stereo, local} = JSON.parse(execFileSync("python3.12", [
  "-B", "-c", "import json; from cad.geo import parcel; print(json.dumps(parcel()))",
], {cwd: new URL("../../", import.meta.url), encoding: "utf8"}));

assert.equal(stereo.length, 67);
assert.equal(local.length, stereo.length);
const wgs = stereo.map(point => proj4(stereo70, "WGS84", point));
function residual(i, x, y) {
  const [lon, lat] = wgs[i];
  const studio = coordinates(x, -y);
  return Math.hypot((studio.lon - lon) * 80270, (studio.lat - lat) * 111110);
}

// În reprezentarea geografică a studioului, capetele au ±referenceLength/2.
assert.ok(residual(8, 260, referenceLength / 2) < 0.00001);
assert.ok(residual(31, 260, -referenceLength / 2) < 0.00001);
const errors = local.map(([x, y], i) => residual(i, x, y));
const max = Math.max(...errors);
console.log({bearing, referenceLength, rows: errors.length, max_m: max, point: errors.indexOf(max) + 1});
assert.ok(max < 0.153, "Diferența dintre conversia studioului și CAD depășește 153 mm");
