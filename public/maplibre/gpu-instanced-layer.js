/* WebGL2 Single-Draw-Call GPU Point Layer for MapLibre v6 (Globe + Mercator).
 * Packs all thermal/hazard points into one Float32Array VBO and renders them
 * in a single gl.drawArrays(gl.POINTS, 0, count) call with soft additive glow
 * and exact MapLibre v6 globe horizon culling. Zero external dependencies.
 */

const FLOATS_PER_POINT = 6; // mercX, mercY, r, g, b, weight
const STRIDE_BYTES = FLOATS_PER_POINT * 4;

const KIND_COLORS = {
  fires: [0.976, 0.451, 0.086],  // #f97316 amber-orange
  hazard: [0.937, 0.267, 0.267], // #ef4444 crimson
};

const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_merc;
layout(location = 1) in vec3 a_color;
layout(location = 2) in float a_weight;

uniform mat4 u_main_matrix;
uniform mat4 u_fallback_matrix;
uniform vec4 u_clipping_plane;
uniform float u_projection_transition;
uniform float u_has_proj_data;
uniform float u_zoom;
uniform float u_dpr;
uniform float u_time;

out vec3 v_color;
out float v_weight;
out float v_pulse;

const float PI = 3.141592653589793;

vec3 projectToSphere(vec2 merc) {
  float spherical_x = merc.x * PI * 2.0 + PI;
  float t = exp(PI - (merc.y * PI * 2.0));
  float t2 = t * t;
  float denom = t2 + 1.0;
  float sin_sy = (t2 - 1.0) / denom;
  float cos_sy = (2.0 * t) / denom;
  return vec3(sin(spherical_x) * cos_sy, sin_sy, cos(spherical_x) * cos_sy);
}

void main() {
  v_color = a_color;
  v_weight = a_weight;
  float phase = (a_merc.x * 37.0 + a_merc.y * 53.0) + u_time * 2.2;
  v_pulse = 0.88 + 0.12 * sin(phase);

  if (u_has_proj_data < 0.5) {
    gl_Position = u_fallback_matrix * vec4(a_merc, 0.0, 1.0);
  } else {
    vec3 spherePos = projectToSphere(a_merc);
    float clipDot = dot(spherePos, u_clipping_plane.xyz) + u_clipping_plane.w;
    if (u_projection_transition > 0.5 && clipDot < 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }
    vec4 globePos = u_main_matrix * vec4(spherePos, 1.0);
    globePos.z = (1.0 - clipDot) * globePos.w;
    if (u_projection_transition > 0.999) {
      gl_Position = globePos;
    } else {
      vec4 flatPos = u_fallback_matrix * vec4(a_merc, 0.0, 1.0);
      if (u_projection_transition < 0.001) {
        gl_Position = flatPos;
      } else {
        const float z_thresh = 0.2;
        vec4 res = globePos;
        res.z = mix(0.0, globePos.z, clamp((u_projection_transition - z_thresh) / (1.0 - z_thresh), 0.0, 1.0));
        res.xyw = mix(flatPos.xyw, globePos.xyw, u_projection_transition);
        gl_Position = res;
      }
    }
  }

  float zoomScale = clamp(mix(5.0, 26.0, clamp((u_zoom - 1.0) / 10.0, 0.0, 1.0)), 4.0, 32.0);
  gl_PointSize = zoomScale * clamp(a_weight, 0.6, 1.5) * u_dpr * (0.94 + 0.06 * v_pulse);
}
`;

const FRAG_SRC = `#version 300 es
precision mediump float;

in vec3 v_color;
in float v_weight;
in float v_pulse;

out vec4 fragColor;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c) * 4.0;
  if (r2 > 1.0) discard;
  float halo = exp(-r2 * 3.4) * (1.0 - r2);
  float core = exp(-r2 * 14.0);
  vec3 col = mix(v_color, vec3(1.0, 0.92, 0.72), core * 0.55);
  float alpha = clamp((halo * 0.42 + core * 0.45) * v_pulse * clamp(v_weight, 0.6, 1.4), 0.0, 0.9);
  fragColor = vec4(col, alpha);
}
`;

function lonLatToMercator(lon, lat) {
  const clampedLat = Math.max(-85.051129, Math.min(85.051129, lat));
  const x = (lon + 180) / 360;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return [x, y];
}

function extractPointCoords(feature) {
  const g = feature?.geometry;
  if (!g) return null;
  if (g.type === 'Point' && Array.isArray(g.coordinates)) {
    const lon = Number(g.coordinates[0]);
    const lat = Number(g.coordinates[1]);
    if (Number.isFinite(lon) && Number.isFinite(lat)) return [lon, lat];
  }
  return null;
}

function extractWeight(feature, kind) {
  const p = feature?.properties;
  if (!p) return 1.0;
  if (kind === 'fires') {
    const frp = Number(p.frp);
    if (Number.isFinite(frp) && frp > 0) return Math.min(1.5, 0.75 + Math.log10(frp + 1) * 0.35);
    const bright = Number(p.bright_ti4 ?? p.brightness);
    if (Number.isFinite(bright) && bright > 280) return Math.min(1.4, 0.7 + (bright - 280) / 150);
    return 1.0;
  }
  const risk = Number(p.risk_score ?? p.hazard_score ?? p.risk ?? p.score);
  if (Number.isFinite(risk)) return Math.max(0.65, Math.min(1.45, risk > 1 ? risk / 100 + 0.5 : 0.7 + risk * 0.7));
  const tier = String(p.risk_tier ?? p.hazard_tier ?? '').toLowerCase();
  if (tier === 'high') return 1.35;
  if (tier === 'medium') return 1.05;
  if (tier === 'low') return 0.75;
  return 1.0;
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('[gpu-instanced-layer] shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createGpuPointLayer(id = 'gev-gpu-thermal') {
  let mapRef = null;
  let glRef = null;
  let program = null;
  let vao = null;
  let vbo = null;
  let uniforms = null;
  let failed = false;
  let enabled = true;
  let dirty = false;
  let totalCount = 0;
  let packedData = new Float32Array(0);
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const buckets = new Map(); // kind -> Float32Array

  function rebuildPacked() {
    let totalFloats = 0;
    for (const arr of buckets.values()) totalFloats += arr.length;
    totalCount = Math.floor(totalFloats / FLOATS_PER_POINT);
    if (totalCount === 0) {
      packedData = new Float32Array(0);
    } else {
      packedData = new Float32Array(totalFloats);
      let offset = 0;
      for (const arr of buckets.values()) {
        packedData.set(arr, offset);
        offset += arr.length;
      }
    }
    dirty = true;
    mapRef?.triggerRepaint?.();
  }

  function setFeatures(features, kind = 'fires') {
    const rgb = KIND_COLORS[kind] || KIND_COLORS.fires;
    if (!Array.isArray(features) || features.length === 0) {
      buckets.delete(kind);
      rebuildPacked();
      return;
    }
    const tmp = new Float32Array(features.length * FLOATS_PER_POINT);
    let idx = 0;
    for (let i = 0; i < features.length; i++) {
      const f = features[i];
      const pt = extractPointCoords(f);
      if (!pt) continue;
      const [mx, my] = lonLatToMercator(pt[0], pt[1]);
      tmp[idx++] = mx;
      tmp[idx++] = my;
      tmp[idx++] = rgb[0];
      tmp[idx++] = rgb[1];
      tmp[idx++] = rgb[2];
      tmp[idx++] = extractWeight(f, kind);
    }
    buckets.set(kind, idx === tmp.length ? tmp : tmp.subarray(0, idx));
    rebuildPacked();
  }

  function setEnabled(bool) {
    enabled = !!bool;
    mapRef?.triggerRepaint?.();
  }

  function cleanupGl(gl) {
    if (!gl) return;
    if (vbo) { gl.deleteBuffer(vbo); vbo = null; }
    if (vao) { gl.deleteVertexArray(vao); vao = null; }
    if (program) { gl.deleteProgram(program); program = null; }
    uniforms = null;
  }

  return {
    id,
    type: 'custom',
    renderingMode: '2d',
    setFeatures,
    setEnabled,

    onAdd(map, gl) {
      mapRef = map;
      glRef = gl;
      failed = false;

      if (!gl || typeof gl.createVertexArray !== 'function') {
        console.warn('[gpu-instanced-layer] WebGL2 not available; layer disabled');
        failed = true;
        return;
      }

      const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);

      try {
        const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        if (!vs || !fs) {
          if (vs) gl.deleteShader(vs);
          if (fs) gl.deleteShader(fs);
          failed = true;
          return;
        }

        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);

        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          console.warn('[gpu-instanced-layer] program link error:', gl.getProgramInfoLog(prog));
          gl.deleteProgram(prog);
          failed = true;
          return;
        }

        program = prog;
        uniforms = {
          mainMatrix: gl.getUniformLocation(prog, 'u_main_matrix'),
          fallbackMatrix: gl.getUniformLocation(prog, 'u_fallback_matrix'),
          clippingPlane: gl.getUniformLocation(prog, 'u_clipping_plane'),
          projectionTransition: gl.getUniformLocation(prog, 'u_projection_transition'),
          hasProjData: gl.getUniformLocation(prog, 'u_has_proj_data'),
          zoom: gl.getUniformLocation(prog, 'u_zoom'),
          dpr: gl.getUniformLocation(prog, 'u_dpr'),
          time: gl.getUniformLocation(prog, 'u_time'),
        };

        vao = gl.createVertexArray();
        vbo = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, packedData.byteLength > 0 ? packedData : 4, gl.STATIC_DRAW);

        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE_BYTES, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE_BYTES, 8);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE_BYTES, 20);
        dirty = false;
      } catch (err) {
        console.warn('[gpu-instanced-layer] init error:', err?.message || err);
        cleanupGl(gl);
        failed = true;
      } finally {
        gl.bindVertexArray(prevVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
      }
    },

    render(gl, options) {
      if (failed || !enabled || totalCount === 0 || !program || !vao || !vbo) return;

      const prevProgram = gl.getParameter(gl.CURRENT_PROGRAM);
      const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      const prevBlend = gl.isEnabled(gl.BLEND);
      const prevBlendSrcRgb = gl.getParameter(gl.BLEND_SRC_RGB);
      const prevBlendDstRgb = gl.getParameter(gl.BLEND_DST_RGB);
      const prevBlendSrcAlpha = gl.getParameter(gl.BLEND_SRC_ALPHA);
      const prevBlendDstAlpha = gl.getParameter(gl.BLEND_DST_ALPHA);
      const prevDepthTest = gl.isEnabled(gl.DEPTH_TEST);
      const prevDepthMask = gl.getParameter(gl.DEPTH_WRITEMASK);

      try {
        gl.useProgram(program);
        gl.bindVertexArray(vao);

        if (dirty) {
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, packedData, gl.STATIC_DRAW);
          dirty = false;
        }

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);

        const pd = options?.defaultProjectionData;
        if (pd?.mainMatrix && pd?.fallbackMatrix) {
          gl.uniform1f(uniforms.hasProjData, 1.0);
          gl.uniformMatrix4fv(uniforms.mainMatrix, false, pd.mainMatrix);
          gl.uniformMatrix4fv(uniforms.fallbackMatrix, false, pd.fallbackMatrix);
          const cp = pd.clippingPlane || [0, 0, 0, 0];
          gl.uniform4f(uniforms.clippingPlane, cp[0] || 0, cp[1] || 0, cp[2] || 0, cp[3] || 0);
          gl.uniform1f(uniforms.projectionTransition, Number(pd.projectionTransition ?? 0));
        } else {
          const mat = options?.modelViewProjectionMatrix || options?.projectionMatrix;
          if (!mat) return;
          gl.uniform1f(uniforms.hasProjData, 0.0);
          gl.uniformMatrix4fv(uniforms.fallbackMatrix, false, mat);
        }

        const zoom = mapRef?.getZoom ? mapRef.getZoom() : 2.0;
        const rawDpr = mapRef?.getPixelRatio ? mapRef.getPixelRatio() : (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
        const dpr = Math.min(Math.max(1.0, rawDpr || 1.0), 2.0);
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        gl.uniform1f(uniforms.zoom, zoom);
        gl.uniform1f(uniforms.dpr, dpr);
        gl.uniform1f(uniforms.time, ((now - startMs) * 0.001) % 628.3185);

        gl.drawArrays(gl.POINTS, 0, totalCount);
      } finally {
        gl.bindVertexArray(prevVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
        gl.useProgram(prevProgram);
        if (prevBlend) gl.enable(gl.BLEND);
        else gl.disable(gl.BLEND);
        gl.blendFuncSeparate(prevBlendSrcRgb, prevBlendDstRgb, prevBlendSrcAlpha, prevBlendDstAlpha);
        if (prevDepthTest) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(prevDepthMask);
      }
    },

    onRemove(_map, gl) {
      cleanupGl(gl || glRef);
      buckets.clear();
      packedData = new Float32Array(0);
      totalCount = 0;
      mapRef = null;
      glRef = null;
    },
  };
}
