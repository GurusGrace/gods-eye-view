import * as Cesium from 'cesium';

/** Opt-in regional map context; retains all existing layers and sources. */
export function installNavigationQualityView(viewer){
  const panel=document.getElementById('caregap-panel');
  if(!panel){
    let cleanup=null;
    const observer=new MutationObserver(()=>{
      if(document.getElementById('caregap-panel')){observer.disconnect();cleanup=installNavigationQualityView(viewer);}
    });
    observer.observe(document.body,{childList:true,subtree:true});
    return()=>{observer.disconnect();cleanup?.();};
  }
  const button=document.createElement('button'),status=document.createElement('div');
  button.textContent='Aircraft navigation quality';button.type='button';button.setAttribute('aria-pressed','false');
  status.style.cssText='font-size:12px;padding:6px;max-width:520px;white-space:normal';
  panel.append(button,status);
  let enabled=false,dead=false,controller=null,timer=null,source=null,generation=0;
  const credit=new Cesium.Credit('Navigation quality: adsb.lol · ODbL 1.0 · aircraft reports, coverage unknown');
  const credits=viewer.scene.frameState?.creditDisplay;
  async function refresh(){
    if(!enabled||dead)return;
    const epoch=++generation;controller?.abort();controller=new AbortController();
    const camera=viewer.camera.positionCartographic;
    const lat=Cesium.Math.toDegrees(camera.latitude),lon=Cesium.Math.toDegrees(camera.longitude);
    status.textContent='Loading regional navigation-quality reports…';
    try{
      const response=await fetch(`/api/caregap/navigation-quality?lat=${lat}&lon=${lon}`,{signal:controller.signal});
      const data=await response.json();if(!response.ok)throw Error(data.error||'Source unavailable');
      if(dead||!enabled||epoch!==generation)return;
      const next=new Cesium.CustomDataSource('Aircraft navigation quality');
      for(const f of data.features){
        const p=f.properties,ring=f.geometry.coordinates[0];
        const color=p.state==='low-accuracy-reported'?Cesium.Color.ORANGE:Cesium.Color.SLATEGRAY;
        next.entities.add({polygon:{hierarchy:Cesium.Cartesian3.fromDegreesArray(ring.flat()),material:color.withAlpha(.22),outline:false},description:`${p.state}; ${p.samples} aircraft samples; ${p.reported} accuracy reports; ${p.low_accuracy} low; ${p.unspecified} unspecified. Observed ${p.observed_at||'unknown'}. Interference cause and coverage unknown.`});
      }
      const added=await viewer.dataSources.add(next);
      if(dead||!enabled||epoch!==generation){viewer.dataSources.remove(added,true);return;}
      if(source)viewer.dataSources.remove(source,true);source=added;
      status.textContent=`${data.features.length} regional cells · observed ${data.observed_at||'unknown'}${data.stale?' · STALE':''}. Reported accuracy only; interference, coverage and route safety unknown.`;
      viewer.scene.requestRender();
    }catch(error){if(error.name!=='AbortError'){if(source)viewer.dataSources.remove(source,true);source=null;status.textContent='Navigation-quality source unavailable. Coverage and interference remain unknown.';}}
    finally{if(enabled&&!dead&&epoch===generation)timer=setTimeout(refresh,60000);}
  }
  button.onclick=()=>{enabled=!enabled;button.setAttribute('aria-pressed',String(enabled));clearTimeout(timer);generation++;
    if(enabled){credits?.addStaticCredit(credit);refresh();}else{controller?.abort();if(source)viewer.dataSources.remove(source,true);source=null;status.textContent='';credits?.removeStaticCredit(credit);viewer.scene.requestRender();}};
  return()=>{dead=true;enabled=false;generation++;clearTimeout(timer);controller?.abort();if(source)viewer.dataSources.remove(source,true);credits?.removeStaticCredit(credit);button.remove();status.remove();};
}
