import * as Cesium from 'cesium';

export const NIGHT_MAP_URL=new URL('./assets/earth-night-4k.jpg',import.meta.url).href;
const WATER_MASK_URL=new URL('./assets/earth-water-mask-2k.bin',import.meta.url).href;

// Original shader: georeferenced static textures, with no simulated observations.
export const NATURAL_EARTH_FRAGMENT=`
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
  vec3 p=normalize(fsInput.attributes.positionWC);
  float lon=atan(p.y,p.x);
  float lat=atan(p.z,length(p.xy)*0.99330562001);
  vec2 uv=vec2(fract(lon/czm_twoPi+0.5),clamp(lat/czm_pi+0.5,0.001,0.999));
  float water=texture(uWaterMask,uv).r;
  material.roughness=mix(0.94,0.28,water);
  vec3 surfaceNormal=normalize(vec3(p.xy,p.z/0.99330562001));
  float night=1.0-smoothstep(-0.15,0.12,dot(surfaceNormal,czm_sunDirectionWC));
  vec3 cityLights=pow(texture(uNightMap,uv).rgb,vec3(2.2));
  material.emissive+=cityLights*night*0.85;
}`;

/** Decode only on first orbital entry. No per-frame fetches or extra passes. */
export async function createNaturalEarthMaterial({signal}={}) {
  const imageResource=new Cesium.Resource({url:NIGHT_MAP_URL});
  const [response,image]=await Promise.all([
    fetch(WATER_MASK_URL,{signal}),
    imageResource.fetchImage({preferImageBitmap:false}),
  ]);
  if(!response.ok)throw Error('Water-mask asset unavailable');
  const mask=new Uint8Array(await response.arrayBuffer());
  if(mask.length!==2048*1024)throw Error('Unexpected water-mask dimensions');
  signal?.throwIfAborted();
  // The original grayscale values are preserved; rows were reordered once
  // for WebGL's bottom-up convention. RGBA keeps WebGL1/2 compatibility.
  const rgba=new Uint8Array(mask.length*4);
  for(let i=0;i<mask.length;i++){rgba[i*4]=mask[i];rgba[i*4+3]=255;}
  const readyImage=new Cesium.Resource({url:NIGHT_MAP_URL});
  readyImage.fetchImage=()=>Promise.resolve(image);
  return new Cesium.CustomShader({
    uniforms:{
      uNightMap:{type:Cesium.UniformType.SAMPLER_2D,value:new Cesium.TextureUniform({url:readyImage,maximumAnisotropy:4})},
      uWaterMask:{type:Cesium.UniformType.SAMPLER_2D,value:new Cesium.TextureUniform({typedArray:rgba,width:2048,height:1024})},
    },
    fragmentShaderText:NATURAL_EARTH_FRAGMENT,
  });
}
