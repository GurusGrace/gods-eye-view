import {CameraEventType, Cartesian2, Cartesian3, SceneMode} from 'cesium';

/** Frame-paced wheel zoom with one picked anchor per gesture. Touch/drag and
 * close-ground input retain the native controller; no layer/detail changes.
 */
export function installSmoothWheelZoom(viewer, {now=()=>performance.now(), requestFrame=requestAnimationFrame, cancelFrame=cancelAnimationFrame, smoothingMs=100, gain=.0008, nearRangeM=500}={}) {
  const canvas=viewer?.canvas,scene=viewer?.scene,camera=viewer?.camera;
  const controller=scene?.screenSpaceCameraController;
  if(!canvas?.addEventListener||!controller||typeof camera?.move!=='function')return()=>{};
  const originalTypes=controller.zoomEventTypes;
  const originalCancelFlight=camera.cancelFlight;
  const types=Array.isArray(originalTypes)?originalTypes:originalTypes===undefined?[]:[originalTypes];
  const filtered=types.filter(t=>t!==CameraEventType.WHEEL&&t?.eventType!==CameraEventType.WHEEL);
  let anchor=null,targetRange=0,lastInput=-Infinity,frame=null,previous=0,dead=false;
  const centre=new Cartesian2(),direction=new Cartesian3(),localDirection=new Cartesian3();
  const native=()=>{if(controller.zoomEventTypes===filtered)controller.zoomEventTypes=originalTypes;};
  const stop=()=>{if(frame!==null)cancelFrame(frame);frame=null;anchor=null;};
  const tick=()=>{
    frame=null;
    if(dead||viewer.isDestroyed?.()||!anchor||controller.enableInputs===false||controller.enableZoom===false)return stop();
    // Exponential easing is stable for the full elapsed interval. Clamping
    // time made delayed frames stretch a short gesture into a long zoom tail.
    const t=now(),dt=Math.max(1,t-previous);previous=t;
    const range=Cartesian3.distance(camera.positionWC,anchor);
    const error=range-targetRange;
    if(Math.abs(error)<.05)return stop();
    const step=error*(1-Math.exp(-dt/smoothingMs));
    Cartesian3.subtract(anchor,camera.positionWC,direction);
    Cartesian3.normalize(direction,direction);
    if(camera.worldToCameraCoordinatesVector)camera.worldToCameraCoordinatesVector(direction,localDirection);
    else Cartesian3.clone(direction,localDirection);
    camera.move(localDirection,step);
    scene.requestRender?.();
    frame=requestFrame(tick);
  };
  const wheel=event=>{
    if(dead||event.defaultPrevented||event.altKey||event.metaKey||event.shiftKey||controller.enableInputs===false||controller.enableZoom===false||!Number.isFinite(event.deltaY)||!event.deltaY)return;
    if((scene.mode!==undefined&&scene.mode!==SceneMode.SCENE3D)||Number(camera.positionCartographic?.height)<0){stop();native();return;}
    const t=now();
    if(!anchor||t-lastInput>500){
      // Anchor on the ground point under the pointer, not the screen centre.
      // The anchor stays fixed on screen for the gesture, so the terrain the
      // user is pointing at must not slide away while the camera closes in.
      // Cesium's own controller and MapLibre's scroll zoom both anchor on the
      // pointer; windowPosition is canvas-relative CSS pixels, top-left origin.
      const rect=canvas.getBoundingClientRect?.();
      // Continental altitude: the pointer's ellipsoid point lies far off to the
      // side of a globe that already fills the screen, so following it swings
      // the camera thousands of km per notch. Anchor at the centre until the
      // view is local enough for the point to mean what the eye reads.
      const continental=Number(camera.positionCartographic?.height)>=100_000;
      const hasPointer=!!rect&&!continental&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY);
      centre.x=hasPointer?event.clientX-rect.left:canvas.clientWidth/2;
      centre.y=hasPointer?event.clientY-rect.top:canvas.clientHeight/2;
      let picked;
      // At continental altitude, a geometric Earth anchor avoids a blocking
      // depth-buffer readback. Close views still anchor on the visible mesh.
      if(continental)
        try{picked=camera.pickEllipsoid?.(centre,scene.globe?.ellipsoid,new Cartesian3());}catch{/* precise fallback */}
      try{if(!picked&&scene.pickPositionSupported)picked=scene.pickPosition(centre,new Cartesian3());}catch{/* ellipsoid fallback */}
      if(!picked)try{picked=camera.pickEllipsoid?.(centre,scene.globe?.ellipsoid,new Cartesian3());}catch{/* native fallback */}
      if(!picked){stop();native();return;}
      anchor=Cartesian3.clone(picked);targetRange=Cartesian3.distance(camera.positionWC,anchor);
    }
    const current=Cartesian3.distance(camera.positionWC,anchor);
    const modeFactor=event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1;
    const delta=Math.max(-240,Math.min(240,event.deltaY*modeFactor));
    const desired=Math.max(nearRangeM,Math.min(5e7,targetRange*Math.exp(delta*gain)));
    if(current<=nearRangeM*1.1||(delta<0&&desired<=nearRangeM)){stop();native();return;}
    controller.zoomEventTypes=filtered;
    event.preventDefault();originalCancelFlight?.call(camera);lastInput=t;targetRange=desired;
    if(frame===null){previous=t;frame=requestFrame(tick);}
  };
  const pointer=()=>{stop();native();};
  const pointerTarget=canvas.ownerDocument||canvas;
  let cancelHook=null;
  if(typeof originalCancelFlight==='function'){
    cancelHook=function(...args){pointer();return originalCancelFlight.apply(this,args);};
    camera.cancelFlight=cancelHook;
  }
  canvas.addEventListener('wheel',wheel,{capture:true,passive:false});
  pointerTarget.addEventListener('pointerdown',pointer,{capture:true,passive:true});
  pointerTarget.addEventListener('keydown',pointer,{capture:true});
  const dispose=()=>{dead=true;stop();native();canvas.removeEventListener('wheel',wheel,true);pointerTarget.removeEventListener('pointerdown',pointer,true);pointerTarget.removeEventListener('keydown',pointer,true);if(cancelHook&&camera.cancelFlight===cancelHook)camera.cancelFlight=originalCancelFlight;};
  dispose.cancel=pointer;
  return dispose;
}
