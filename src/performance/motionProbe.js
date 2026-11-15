import {installMotionTileBudget} from './motionTileBudget.js';
import {installWheelPickCache} from './wheelPickCache.js';
import {installSmoothWheelZoom} from './smoothWheelZoom.js';
import {installCameraHeightCache} from './cameraHeightCache.js';
import {installAdaptiveResolution} from './adaptiveResolution.js';
import {summarizeMotionTiming} from './motionTiming.js';
/** Opt-in local QA controls; absent from normal pages and production builds. */
export function installMotionProbe({viewer, sample, doc = document}) {
  if (!new URLSearchParams(location.search).has('qaMotion')) return () => {};
  const root = doc.createElement('section');
  root.id = 'motion-qa';
  root.style.cssText = 'position:fixed;right:12px;top:90px;z-index:10000;width:280px;padding:12px;background:#101e2af5;color:#edf4fa;border:1px solid #8196a8;border-radius:10px;font:12px/1.4 system-ui';
  const title = doc.createElement('strong'); title.textContent = 'Web motion check';
  const status = doc.createElement('div'); status.textContent = 'Current layers retained. Camera restored after each test.';
  const output = doc.createElement('pre'); output.id = 'motion-qa-result';
  output.style.cssText = 'max-height:220px;overflow:auto;white-space:pre-wrap;font:10px/1.3 monospace';
  root.append(title, status);
  let busy = false, timer = null, dead = false;
  let stopBudget = null;
  let stopPixelBudget = null;
  let stopPickCache = null;
  let stopSmoothWheel = null;
  let stopHeightCache = null;
  let stopAdaptiveResolution = null;
  const buttons = [];
  const run = async mode => {
    if (busy || dead) return;
    busy = true; buttons.forEach(b => b.disabled = true);
    const camera = viewer.camera;
    const saved = {destination:camera.position.clone(), orientation:{heading:camera.heading,pitch:camera.pitch,roll:camera.roll}};
    const heights = [];
    const inputTimes=[],animationFrameTimes=[];
    let animationFrame=null;
    let inputEventsSent = 0;
    const heightStatsBefore = stopHeightCache?.stats ? {...stopHeightCache.stats} : {};
    const longTasks = [];
    const layerCosts = [];
    const measured = new Map(), restores=[];
    const timeMethod = (object,key,label,metadata={}) => {
      if (typeof object?.[key] !== 'function') return;
      const original=object[key];
      const row={label,calls:0,totalMs:0,maxMs:0,...metadata};measured.set(label,row);
      object[key]=function(...args){const start=performance.now();if(key==='readPixels'&&!row.stack)row.stack=new Error().stack;if(key==='getHeight'&&args[0]!==viewer.camera.positionCartographic&&!row.nonCameraStack)row.nonCameraStack=new Error().stack;try{return original.apply(this,args);}finally{const ms=performance.now()-start;row.calls++;row.totalMs+=ms;row.maxMs=Math.max(row.maxMs,ms);}};
      restores.push(()=>object[key]=original);
    };
    timeMethod(viewer.dataSourceDisplay,'update','entity updates');
    timeMethod(viewer.scene.preRender,'raiseEvent','pre-render callbacks');
    timeMethod(viewer.scene.postRender,'raiseEvent','post-render callbacks');
    timeMethod(viewer.scene.preUpdate,'raiseEvent','pre-update callbacks');
    timeMethod(viewer.scene.postUpdate,'raiseEvent','post-update callbacks');
    timeMethod(viewer.scene,'render','scene render');
    timeMethod(viewer.cesiumWidget,'render','widget render');
    timeMethod(viewer.cesiumWidget,'resize','widget resize');
    timeMethod(viewer.clock?.onTick,'raiseEvent','clock callbacks');
    timeMethod(viewer.scene.screenSpaceCameraController,'update','camera controller');
    timeMethod(viewer.scene,'initializeFrame','scene initialization');
    timeMethod(viewer.camera,'update','camera transforms');
    timeMethod(viewer.camera.changed,'raiseEvent','camera changed callbacks');
    timeMethod(viewer.scene,'getHeight','ground height queries');
    const gl=viewer.canvas.getContext('webgl2')||viewer.canvas.getContext('webgl');
    for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','bufferSubData','texImage2D','texSubImage2D','readPixels','finish','flush','clear','bindFramebuffer','blitFramebuffer','getParameter','getError','checkFramebufferStatus']) timeMethod(gl,method,`WebGL ${method}`);
    for(let i=0;i<viewer.scene.primitives.length;i++) {
      const primitive=viewer.scene.primitives.get(i);
      if(primitive.show!==false) timeMethod(primitive,'update',`primitive ${i}: ${primitive.constructor?.name||'unknown'}`,{size:Number.isFinite(primitive.length)?primitive.length:null,renderSlots:Number.isFinite(primitive.renderSlotCount)?primitive.renderSlotCount:null,visibleCount:Number.isFinite(primitive.visibleCount)?primitive.visibleCount:null});
    }
    let observer = null;
    if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
      observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration}))));
      observer.observe({type:'longtask'});
    }
    const started = performance.now();
    const sampleAnimationFrame=()=>{
      if(dead)return;
      animationFrameTimes.push(performance.now()-started);
      animationFrame=requestAnimationFrame(sampleAnimationFrame);
    };
    animationFrame=requestAnimationFrame(sampleAnimationFrame);
    const remove = viewer.scene.postRender.addEventListener(() => heights.push({t:Math.round(performance.now()-started),height:camera.positionCartographic.height}));
    status.textContent = 'Recording for six seconds…';
    if (mode !== 'idle') {
      timer = setInterval(() => {
        const t = performance.now() - started;
        if (t < 600 || t > 4600 || (t > 2300 && t < 2900)) return;
        const sign = t < 2300 ? -1 : 1;
        inputEventsSent++;
        inputTimes.push(t);
        viewer.canvas.dispatchEvent(new WheelEvent('wheel', {deltaY:sign*(mode==='pinch'?1.5:12),deltaMode:0,ctrlKey:mode==='pinch',clientX:viewer.canvas.clientWidth/2,clientY:viewer.canvas.clientHeight/2,bubbles:true,cancelable:true}));
      },100);
    }
    try {
      const result = await sample({durationMs:6000,sampleLabel:`web-${mode}`});
      result.motionTileBudget = Boolean(stopBudget);
      result.motionPixelBudget = Boolean(stopPixelBudget);
      result.wheelPickCache = Boolean(stopPickCache);
      result.smoothWheel = Boolean(stopSmoothWheel);
      result.requestOnlyTilePump = true;
      result.cameraHeightCache = Boolean(stopHeightCache);
      result.adaptiveResolution = Boolean(stopAdaptiveResolution);
      result.resolutionMode = viewer.canvas.dataset.mapResolutionMode || null;
      result.renderBuffer = {width:viewer.canvas.width,height:viewer.canvas.height,cssWidth:viewer.canvas.clientWidth,cssHeight:viewer.canvas.clientHeight};
      result.cameraHeightCacheStats = stopHeightCache?.stats ? Object.fromEntries(Object.entries(stopHeightCache.stats).map(([key,value])=>[key,value-(heightStatsBefore[key]||0)])) : null;
      result.inputEventsSent = inputEventsSent;
      observer?.disconnect(); observer = null;
      result.mainThreadLongTasks = longTasks;
      result.mainThreadBlockedMs = longTasks.reduce((sum,e)=>sum+e.duration,0);
      result.cpuStages=[...measured.values()].sort((a,b)=>b.totalMs-a.totalMs);
      result.cameraHeights = heights;
      result.inputTimes=inputTimes;
      result.motionTiming=summarizeMotionTiming({animationFrameTimes,renderFrames:heights,inputTimes});
      output.textContent = JSON.stringify(result);
      status.textContent = `${mode}: ${result.fps?.toFixed(1)} FPS · p95 ${result.p95FrameMs?.toFixed(1)} ms`;
    } catch (error) { status.textContent = `Sample failed: ${error.name}`; }
    finally {
      clearInterval(timer); timer = null; remove();
      if(animationFrame!==null)cancelAnimationFrame(animationFrame);
      observer?.disconnect();
      restores.forEach(restore=>restore());
      stopSmoothWheel?.cancel?.();
      if (mode !== 'idle' && !viewer.isDestroyed?.()) camera.setView(saved);
      busy = false; buttons.forEach(b => b.disabled = false);
    }
  };
  for (const [label,mode] of [['Record idle','idle'],['Record wheel','wheel'],['Record pinch','pinch']]) {
    const button = doc.createElement('button'); button.textContent = label;
    button.style.cssText = 'margin:8px 4px 0 0;padding:6px;background:#2c4558;border:1px solid #6e879a;color:white;border-radius:5px';
    button.addEventListener('click', () => run(mode)); buttons.push(button); root.append(button);
  }
  root.append(output); doc.body.append(root);
  const budgetButton=doc.createElement('button');budgetButton.textContent='Enable motion tile budget';
  budgetButton.addEventListener('click',()=>{
    if (busy) return;
    if (stopBudget) {stopBudget();stopBudget=null;budgetButton.textContent='Enable motion tile budget';}
    else {stopBudget=installMotionTileBudget(viewer);budgetButton.textContent='Disable motion tile budget';}
  });
  root.append(budgetButton);
  const pixelButton=doc.createElement('button');pixelButton.textContent='Enable motion pixel budget';
  pixelButton.addEventListener('click',()=>{
    if(busy)return;
    if(stopPixelBudget){stopPixelBudget();stopPixelBudget=null;pixelButton.textContent='Enable motion pixel budget';return;}
    const scale=viewer.resolutionScale;let restoreTimer;
    const begin=()=>{clearTimeout(restoreTimer);viewer.resolutionScale=Math.min(scale,.8);viewer.scene.requestRender();};
    const end=()=>{clearTimeout(restoreTimer);restoreTimer=setTimeout(()=>{viewer.resolutionScale=scale;viewer.scene.requestRender();},180);};
    const startRemove=viewer.camera.moveStart.addEventListener(begin),endRemove=viewer.camera.moveEnd.addEventListener(end);
    stopPixelBudget=()=>{clearTimeout(restoreTimer);startRemove();endRemove();viewer.resolutionScale=scale;viewer.scene.requestRender();};
    pixelButton.textContent='Disable motion pixel budget';
  });root.append(pixelButton);
  const pickButton=doc.createElement('button');pickButton.textContent='Enable wheel pick cache';
  pickButton.addEventListener('click',()=>{if(busy)return;if(stopPickCache){stopPickCache();stopPickCache=null;pickButton.textContent='Enable wheel pick cache';}else{stopPickCache=installWheelPickCache(viewer);pickButton.textContent='Disable wheel pick cache';}});
  root.append(pickButton);
  const smoothButton=doc.createElement('button');smoothButton.textContent='Enable smooth wheel';
  smoothButton.addEventListener('click',()=>{if(busy)return;if(stopSmoothWheel){stopSmoothWheel();stopSmoothWheel=null;smoothButton.textContent='Enable smooth wheel';}else{stopSmoothWheel=installSmoothWheelZoom(viewer);smoothButton.textContent='Disable smooth wheel';}});root.append(smoothButton);
  const heightButton=doc.createElement('button');heightButton.textContent='Enable camera height cache';
  heightButton.addEventListener('click',()=>{if(busy)return;if(stopHeightCache){stopHeightCache();stopHeightCache=null;heightButton.textContent='Enable camera height cache';}else{stopHeightCache=installCameraHeightCache(viewer);heightButton.textContent='Disable camera height cache';}});root.append(heightButton);
  const adaptiveButton=doc.createElement('button');adaptiveButton.textContent='Enable adaptive resolution';
  adaptiveButton.addEventListener('click',()=>{if(busy)return;if(stopAdaptiveResolution){stopAdaptiveResolution();stopAdaptiveResolution=null;adaptiveButton.textContent='Enable adaptive resolution';}else{stopAdaptiveResolution=installAdaptiveResolution(viewer);adaptiveButton.textContent='Disable adaptive resolution';}});root.append(adaptiveButton);
  return () => { dead = true; clearInterval(timer); stopBudget?.(); stopPixelBudget?.(); stopPickCache?.(); stopSmoothWheel?.(); stopHeightCache?.(); stopAdaptiveResolution?.(); root.remove(); };
}
