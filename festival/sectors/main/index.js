import * as T from 'three';
import { fittings } from './structure.js';
import { lights } from './lights.js';
import { stage, delay } from './stage.js';
import { booth, fencing, flooring, runway, stand } from './audience.js';

export function create({ root, edit, rng }) {
  const center = new T.Vector3(-140, 0, 142);
  const { rig, update } = fittings({ root, edit });
  const { wash, update: dim } = lights();
  flooring(rig('Podeaua de concert', -145, 77), rng);
  const show = stage(rig('Scena principală', center.x, center.z, 76), wash);
  runway(rig('Podiumul octogonal', center.x, 120), wash);
  fencing(rig('Barierele de concert', center.x, 50, 90));
  booth(rig('Regia de sunet și lumini', center.x, 51, 14), wash);
  for (const side of [-1, 1]) {
    const wing = side < 0 ? 'vest' : 'est';
    stand(rig('Tribuna de ' + wing, center.x + side*95, 82, 32), wash, side);
    for (const [z, row] of [[20, 'nord'], [122, 'sud']]) {
      delay(rig('Turn de sunet ' + row + '-' + wing, center.x + side*88, z, 17), wash);
    }
  }
  return (time, state) => {
    update(state);
    if (state.edition !== 'festival') return;
    dim(state.night);
    show(time, state);
  };
}
