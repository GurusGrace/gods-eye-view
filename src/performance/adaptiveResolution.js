/** Native density for settled views, without treating a buffer resize as motion. */
export function installAdaptiveResolution(viewer,{windowRef=globalThis.window,clock=globalThis,now=()=>performance.now(),settleMs=350,maxIdlePixels=Number(windowRef?.__gevRenderBudget)||5000000}={}){
  const scene=viewer?.scene,canvas=scene?.canvas,camera=viewer?.camera;
  if(!canvas||!scene.preRender?.addEventListener)return()=>{};
  const base=Number(viewer.resolutionScale)||1;
  // Still frames keep the full native density the owner approved. A moving
  // frame is a different budget: the eye cannot resolve a 2x buffer while the
  // globe is swinging, so motion renders at CSS density and snaps back the
  // moment it settles. Same pixels when you stop, no lag while you turn.
  const motionScale=Math.min(base,1);
  const savedSse=Number(scene.globe?.maximumScreenSpaceError)||3;
  let moving=false,dead=false,timer=null,lastActivity=-Infinity,dragging=false;
  const pose=()=>{const p=camera?.positionWC||camera?.position,d=camera?.directionWC||camera?.direction,u=camera?.upWC||camera?.up;if(!p||!d||!u)return null;return[p.x,p.y,p.z,d.x,d.y,d.z,u.x,u.y,u.z];};
  let previousPose=pose();
  const physicalChange=next=>next&&previousPose&&next.some((v,i)=>Math.abs(v-previousPose[i])>(i<3?.001:1e-8));
  const mark=mode=>{if(canvas.dataset&&canvas.dataset.mapResolutionMode!==mode)canvas.dataset.mapResolutionMode=mode;};
  const apply=scale=>{if(Math.abs(viewer.resolutionScale-scale)>.001){viewer.resolutionScale=scale;scene.requestRender?.();}};
  // A caller (the intro cinematic, a QA harness) can pin the scale for a while.
  // Without this the per-frame sync below re-applied `base` and silently undid
  // every `viewer.resolutionScale` write made from outside.
  const override=()=>{const o=Number(windowRef?.__gevResolutionScale);return Number.isFinite(o)&&o>0?o:null;};
  const setSse=(value)=>{const g=scene.globe;if(!g)return;if(Math.abs((Number(g.maximumScreenSpaceError)||0)-value)>0.01){g.maximumScreenSpaceError=value;scene.requestRender?.();}};
  const sync=()=>{
    if(dead||viewer.isDestroyed?.())return;
    const pinned=override();
    if(pinned!==null){mark('override');apply(pinned);return;}
    if(moving||scene.requestRenderMode!==true){
      mark(moving?'motion':'continuous');
      apply(moving?motionScale:base);
      // Coarser terrain while the camera moves, back to the exact saved value
      // the instant it settles: nothing changes in a still frame.
      if(moving)setSse(savedSse+1);else setSse(savedSse);
      return;
    }
    const area=canvas.clientWidth*canvas.clientHeight;if(!area)return;
    if(scene.globe?.show&&scene.globe.tilesLoaded===false){mark('waiting-globe');return;}
    for(let i=0;i<(scene.primitives?.length||0);i++){const p=scene.primitives.get(i);if(p.show!==false&&p.isCesium3DTileset&&p.tilesLoaded===false){mark('waiting-tiles');return;}}
    const native=Math.min(Number(windowRef?.devicePixelRatio)||1,2,Math.sqrt(maxIdlePixels/area));
    mark('native-idle');apply(Math.max(base,native));setSse(savedSse);
  };
  const settle=()=>{timer=null;if(dead)return;const remaining=settleMs-(now()-lastActivity);if(dragging||remaining>0){timer=clock.setTimeout(settle,Math.max(50,remaining));return;}moving=false;sync();};
  const activity=()=>{moving=true;lastActivity=now();mark('motion');apply(base);if(timer===null)timer=clock.setTimeout(settle,settleMs);};
  const start=()=>{const next=pose();if(!next||!previousPose||physicalChange(next))activity();previousPose=next;};
  const end=()=>{if(moving&&timer===null)timer=clock.setTimeout(settle,settleMs);};
  const removeStart=camera?.moveStart?.addEventListener?.(start),removeEnd=camera?.moveEnd?.addEventListener?.(end);
  const removeRender=scene.preRender.addEventListener(()=>{const next=pose();if(physicalChange(next))activity();previousPose=next;sync();});
  const pointerDown=()=>{dragging=true;activity();},pointerUp=()=>{dragging=false;activity();};
  const doc=canvas.ownerDocument;
  canvas.addEventListener?.('wheel',activity,{capture:true,passive:true});
  canvas.addEventListener?.('pointerdown',pointerDown,{capture:true,passive:true});
  doc?.addEventListener?.('pointerup',pointerUp,{capture:true,passive:true});
  doc?.addEventListener?.('pointercancel',pointerUp,{capture:true,passive:true});
  sync();
  return()=>{dead=true;clock.clearTimeout(timer);removeStart?.();removeEnd?.();removeRender();canvas.removeEventListener?.('wheel',activity,true);canvas.removeEventListener?.('pointerdown',pointerDown,true);doc?.removeEventListener?.('pointerup',pointerUp,true);doc?.removeEventListener?.('pointercancel',pointerUp,true);apply(base);};
}
