// Chooses the view. 3D is used when it starts; otherwise, or if the graphics are
// lost during a level, the 2D view takes over at the same base.

import { h } from '../ui/dom.js';
import { createView2D } from './view2d.js';

export function createView(options, create3D) {
  const el = h('div', { class: 'view' });
  let current = null;
  let placed = '';
  let hidden = false;

  function use2D() {
    const previous = current;
    current = createView2D(options);
    el.replaceChildren(current.el);
    previous?.destroy();
    current.update(placed);
    current.setHidden(hidden);
  }

  try {
    current = create3D({ ...options, onLost: use2D });
    el.append(current.el);
  } catch {
    use2D();
  }

  return {
    el,
    update(nextPlaced) {
      placed = nextPlaced;
      current.update(placed);
    },
    showWrong: (pressed) => current.showWrong(pressed),
    setHidden(nextHidden) {
      hidden = nextHidden;
      current.setHidden(hidden);
    },
    destroy: () => current.destroy(),
  };
}

// 3D needs WebGL 2. Checked before downloading Three.js, to save data.
export function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}
