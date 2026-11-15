/** Temporarily defer fine 3D geometry during camera motion; restore exact detail. */
export function installMotionTileBudget(viewer, {multiplier=2, settleMs=180, requestRender=()=>viewer.scene.requestRender()}={}) {
  const saved = new Map();
  let timer = null, disposed = false;
  const restore = () => {
    for (const [tileset, value] of saved) {
      if (!tileset.isDestroyed?.()) tileset.maximumScreenSpaceError = value;
    }
    saved.clear();
    if (!disposed) requestRender();
  };
  const moving = () => {
    clearTimeout(timer);
    const primitives = viewer.scene.primitives;
    for (let i=0;i<primitives.length;i++) {
      const p = primitives.get(i);
      if (p.show === false || !Number.isFinite(p.maximumScreenSpaceError)) continue;
      if (!saved.has(p)) saved.set(p,p.maximumScreenSpaceError);
      p.maximumScreenSpaceError = saved.get(p)*multiplier;
    }
    requestRender();
  };
  const stopped = () => { clearTimeout(timer); timer=setTimeout(restore,settleMs); };
  const removeStart=viewer.camera.moveStart.addEventListener(moving);
  const removeEnd=viewer.camera.moveEnd.addEventListener(stopped);
  return () => { disposed=true;clearTimeout(timer);removeStart();removeEnd();restore(); };
}
