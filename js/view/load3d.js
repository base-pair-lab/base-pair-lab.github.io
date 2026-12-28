// Loads the 3D view, with Three.js, in the background. Devices without WebGL 2
// never download it.

import { hasWebGL } from './index.js';

let loading = null;
let loaded; // undefined while loading, then the function, or null if 3D cannot be used

export function load3D() {
  loading ??= (hasWebGL() ? import('./view3d.js') : Promise.reject(new Error('no WebGL')))
    .then(
      (module) => module.createView3D,
      () => null,
    )
    .then((create3D) => (loaded = create3D));
  return loading;
}

export const loaded3D = () => loaded;
