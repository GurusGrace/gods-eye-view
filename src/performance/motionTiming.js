/** Diagnostic timing only; never forces a render or changes camera behavior. */
function distribution(values){
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return {count:0,medianMs:null,p95Ms:null,maxMs:null};
  const at=fraction=>sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*fraction)-1)];
  return {count:sorted.length,medianMs:at(.5),p95Ms:at(.95),maxMs:sorted.at(-1)};
}

export function summarizeMotionTiming({animationFrameTimes=[],renderFrames=[],inputTimes=[]}={}){
  const raf=animationFrameTimes.filter(Number.isFinite);
  const gaps=[];
  for(let i=1;i<raf.length;i++)if(raf[i]>raf[i-1])gaps.push(raf[i]-raf[i-1]);
  const changed=[];
  for(let i=1;i<renderFrames.length;i++){
    const frame=renderFrames[i],prior=renderFrames[i-1];
    if(Number.isFinite(frame?.t)&&Number.isFinite(frame?.height)&&Number.isFinite(prior?.height)&&Math.abs(frame.height-prior.height)>.01)changed.push(frame.t);
  }
  const latencies=[];let unpresented=0;
  for(const input of inputTimes){
    if(!Number.isFinite(input))continue;
    const next=changed.find(time=>time>=input);
    if(next===undefined)unpresented++;else latencies.push(next-input);
  }
  return {
    animationFrameCadence:distribution(gaps),
    inputToNextCameraRender:{...distribution(latencies),unpresentedInputs:unpresented},
    limitation:'Input-to-camera-render proxy, not display/input-device latency. Idle render averages are not continuous-motion FPS.',
  };
}
