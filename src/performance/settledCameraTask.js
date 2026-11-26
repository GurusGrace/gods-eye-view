/** Defer optional GPU picking until the camera really settles; cancel stale work. */
export function installSettledCameraTask(viewer, task, {clock=globalThis,delayMs=450}={}) {
  let timer=null,idle=null,generation=0,dead=false;
  const cancel=()=>{
    generation++;
    if(timer!==null)clock.clearTimeout(timer);
    if(idle!==null)clock.cancelIdleCallback?.(idle);
    timer=idle=null;
  };
  const end=()=>{
    cancel();const ticket=generation;
    timer=clock.setTimeout(()=>{
      timer=null;
      const run=()=>{idle=null;if(!dead&&ticket===generation&&!viewer.isDestroyed?.())task();};
      if(clock.requestIdleCallback)idle=clock.requestIdleCallback(run);
      else run();
    },delayMs);
  };
  // Optional chaining: a minimal viewer stub (unit tests, headless runners)
  // has no camera move events. The prewarm still runs; it just cannot cancel
  // early on a move, and teardown below is already null-safe.
  const startRemove=viewer.camera?.moveStart?.addEventListener?.(cancel);
  const endRemove=viewer.camera?.moveEnd?.addEventListener?.(end);
  return()=>{dead=true;cancel();startRemove?.();endRemove?.();};
}
