import * as Cesium from 'cesium';
import {createNaturalEarthMaterial} from './naturalEarthMaterial.js';

export const NASA_EARTH_URL = new URL('./assets/nasa-earth-clouds-2023.glb', import.meta.url).href;
export const NASA_EARTH_SCALE = 6378137 / 500;
// The GLB's +X face is centered on 45 W; glTF Y-up becomes ECEF Z-up.
export const NASA_EARTH_ROTATION = -Math.PI / 4;

/** A static orbital backdrop; never a terrain, weather or facility source. */
export function installFarEarth(viewer, {
  controller,
  hasDrapedImagery = () => false,
  createModel = options => Cesium.Model.fromGltfAsync(options),
  createMaterial = createNaturalEarthMaterial,
  enterHeight = 6_000_000,
  exitHeight = 4_500_000,
  now = () => performance.now(),
} = {}) {
  const scene = viewer.scene;
  let credit = new Cesium.Credit('NASA / VTAD · Earth with Clouds · static 2023 model', true);
  const creditDisplay = scene.frameState?.creditDisplay;
  let model = null, loading = false, failed = false, dead = false;
  let material=null;const assetsAbort=new AbortController();
  let active = false, saved = null, readyDeadline = 0;
  const mark = value => { if(scene.canvas?.dataset)scene.canvas.dataset.farEarthSource=value; };
  const restore = () => {
    if(model)model.show=false;
    if(!active)return;
    if(saved?.id===controller?.getActiveId?.()) {
      scene.globe.show=saved.globe;
      if(saved.host&&!saved.host.isDestroyed?.())saved.host.show=saved.hostShow;
    }
    saved=null;active=false;creditDisplay?.removeStaticCredit?.(credit);
    mark('map-provider');scene.requestRender?.();
  };
  const load = async () => {
    if(loading||model||failed||dead)return;
    loading=true;
    try {
      try {material=await createMaterial({signal:assetsAbort.signal});}
      catch {if(dead)return;console.warn('[Far Earth] Optional surface materials unavailable; using the original NASA appearance.');}
      if(dead){material?.destroy?.();material=null;return;}
      if(material)credit=new Cesium.Credit('NASA / VTAD · static 2023 Earth · Surface lighting: Solar System Scope, CC BY 4.0',true);
      const result=await createModel({
        url:NASA_EARTH_URL,
        modelMatrix:Cesium.Matrix4.fromRotationTranslation(Cesium.Matrix3.fromRotationZ(NASA_EARTH_ROTATION)),
        scale:NASA_EARTH_SCALE,
        show:false,allowPicking:false,incrementallyLoadTextures:false,
        enableVerticalExaggeration:false,environmentMapOptions:{enabled:false},
        customShader:material||undefined,
      });
      if(dead){result.destroy?.();material?.destroy?.();material=null;return;}
      model=scene.primitives.add(result);readyDeadline=now()+15000;
      scene.requestRender?.();
    } catch {
      material?.destroy?.();material=null;
      failed=true;mark('provider-fallback');
      console.warn('[Far Earth] NASA backdrop unavailable; retaining the selected map.');
    } finally {loading=false;}
  };
  const sync = () => {
    if(dead)return;
    const height=viewer.camera.positionCartographic?.height;
    // Manual alternate sources and live draped imagery retain their own host.
    const eligible=controller?.getActiveId?.()==='photoreal'&&!hasDrapedImagery()&&
      scene.mode===Cesium.SceneMode.SCENE3D&&Number.isFinite(height)&&height>(active?exitHeight:enterHeight);
    if(!eligible){restore();return;}
    if(!model){load();return;}
    if(model.ready===false){
      if(now()<readyDeadline)scene.requestRender?.();
      else {failed=true;model.show=false;mark('provider-fallback');}
      return;
    }
    if(failed)return;
    if(!active){
      const host=controller.getImageryHostTileset?.();
      if(!host)return;
      saved={id:controller.getActiveId(),globe:scene.globe.show,host,hostShow:host.show};
      host.show=false;scene.globe.show=false;model.show=true;active=true;
      creditDisplay?.addStaticCredit?.(credit);mark('nasa-2023-static');scene.requestRender?.();
    }
  };
  const removeRender=scene.preRender.addEventListener(sync);
  const removeChange=controller?.subscribe?.(()=>{restore();sync();});
  mark('map-provider');sync();
  return()=>{
    dead=true;assetsAbort.abort();removeRender?.();removeChange?.();restore();
    if(model&&!model.isDestroyed?.()){
      if(!scene.primitives.remove(model))model.destroy?.();
    }
    material?.destroy?.();material=null;
    if(scene.canvas?.dataset)delete scene.canvas.dataset.farEarthSource;
  };
}
