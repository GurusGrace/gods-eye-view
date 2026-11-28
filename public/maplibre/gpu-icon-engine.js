/* Unified WebGL2 Sprite-Atlas Icon Engine for MapLibre v6 (Globe + Mercator).
 * Renders all CareGap + live-fire point datasets in a single instanced draw
 * call (gl.drawArraysInstanced) using a HiDPI 512x64 (8 x 64x64) sprite atlas,
 * smooth zoom morphing (discs < z8.2 -> crisp vector icons >= z9.2),
 * zoom-out overdraw decimation (< z5, keeping fires 100% visible), and
 * exact MapLibre v6 globe horizon culling. Zero external dependencies.
 */

const FLOATS_PER_INSTANCE = 6; // mercX, mercY, r, g, b, slotIdx
const STRIDE_BYTES = FLOATS_PER_INSTANCE * 4;

const ATLAS_SLOTS = 8;
const SLOT_SIZE = 64;
const ATLAS_WIDTH = ATLAS_SLOTS * SLOT_SIZE; // 512
const ATLAS_HEIGHT = SLOT_SIZE;              // 64

const SLOT_BY_NAME = {
  facility: 0,
  flame: 1,
  hazard: 2,
  gap: 3,
  population: 4,
  travel: 5,
  water: 6,
  network: 7,
  gurdwara: 7,
};

const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_quad;  // [-1, 1] unit quad
layout(location = 1) in vec2 a_merc;  // [0, 1] Mercator
layout(location = 2) in vec3 a_color; // RGB [0, 1]
layout(location = 3) in float a_slot; // 0..7

uniform mat4 u_main_matrix;
uniform mat4 u_fallback_matrix;
uniform vec4 u_clipping_plane;
uniform float u_projection_transition;
uniform float u_has_proj_data;
uniform float u_zoom;
uniform float u_dpr;
uniform vec2 u_viewport;

out vec2 v_uv;
out vec2 v_quad;
out vec3 v_color;
out float v_slot;
out float v_morph;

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
  // Zoom-out overdraw guard: below zoom 5, decimate non-fire instances cleanly
  // so Vega 8 never overdraws 80k quads at global zoom. Fires (slot 1) stay 100% visible.
  if (u_zoom < 5.0 && abs(a_slot - 1.0) > 0.25) {
    int stride = u_zoom < 2.5 ? 16 : (u_zoom < 3.8 ? 8 : 4);
    if ((gl_InstanceID % stride) != 0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
  }

  vec4 centerPos;
  if (u_has_proj_data < 0.5) {
    centerPos = u_fallback_matrix * vec4(a_merc, 0.0, 1.0);
  } else {
    vec3 spherePos = projectToSphere(a_merc);
    float clipDot = dot(spherePos, u_clipping_plane.xyz) + u_clipping_plane.w;
    if (u_projection_transition > 0.5 && clipDot < 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec4 globePos = u_main_matrix * vec4(spherePos, 1.0);
    globePos.z = (1.0 - clipDot) * globePos.w;
    if (u_projection_transition > 0.999) {
      centerPos = globePos;
    } else {
      vec4 flatPos = u_fallback_matrix * vec4(a_merc, 0.0, 1.0);
      if (u_projection_transition < 0.001) {
        centerPos = flatPos;
      } else {
        const float z_thresh = 0.2;
        vec4 res = globePos;
        res.z = mix(0.0, globePos.z, clamp((u_projection_transition - z_thresh) / (1.0 - z_thresh), 0.0, 1.0));
        res.xyw = mix(flatPos.xyw, globePos.xyw, u_projection_transition);
        centerPos = res;
      }
    }
  }

  float morph = smoothstep(8.2, 9.2, u_zoom);
  float discRadius = mix(3.2, 6.2, clamp((u_zoom - 1.0) / 7.5, 0.0, 1.0));
  float iconRadius = mix(11.5, 15.0, clamp((u_zoom - 9.0) / 5.0, 0.0, 1.0));
  float radiusPx = mix(discRadius, iconRadius, morph) * u_dpr;

  vec2 offsetNdc = a_quad * (radiusPx * 2.0 / max(u_viewport, vec2(1.0)));
  gl_Position = centerPos + vec4(offsetNdc * centerPos.w, 0.0, 0.0);

  v_quad = a_quad;
  v_uv = vec2(a_quad.x * 0.5 + 0.5, 0.5 - a_quad.y * 0.5);
  v_color = a_color;
  v_slot = a_slot;
  v_morph = morph;
}
`;

const FRAG_SRC = `#version 300 es
precision mediump float;

uniform sampler2D u_atlas;
uniform float u_slots;

in vec2 v_uv;
in vec2 v_quad;
in vec3 v_color;
in float v_slot;
in float v_morph;

out vec4 fragColor;

void main() {
  // Crisp anti-aliased colour-coded disc (z < 8.2)
  float r = length(v_quad);
  float discAlpha = 1.0 - smoothstep(0.78, 0.98, r);
  float rim = smoothstep(0.56, 0.78, r);
  vec3 discCol = mix(v_color, vec3(0.06, 0.09, 0.14), rim * 0.78);
  vec4 discSample = vec4(discCol, discAlpha * 0.92);

  // Fast path below morph start
  if (v_morph <= 0.005) {
    if (discSample.a < 0.02) discard;
    fragColor = discSample;
    return;
  }

  // Sample 512x64 sprite atlas:
  // R channel = badge fill mask, G channel = white glyph mask, A = silhouette alpha
  float slot = clamp(floor(v_slot + 0.5), 0.0, u_slots - 1.0);
  float u = (slot + clamp(v_uv.x, 0.015, 0.985)) / u_slots;
  float v = clamp(v_uv.y, 0.015, 0.985);
  vec4 tex = texture(u_atlas, vec2(u, v));

  vec3 badgeCol = mix(vec3(0.05, 0.08, 0.13), v_color, tex.r);
  vec3 iconCol = mix(badgeCol, vec3(1.0), tex.g);
  vec4 iconSample = vec4(iconCol, tex.a);

  vec4 outCol = mix(discSample, iconSample, v_morph);
  if (outCol.a < 0.02) discard;
  fragColor = outCol;
}
`;

function parseColor(color) {
  if (Array.isArray(color) && color.length >= 3) {
    return [
      Math.max(0, Math.min(1, Number(color[0]) || 0)),
      Math.max(0, Math.min(1, Number(color[1]) || 0)),
      Math.max(0, Math.min(1, Number(color[2]) || 0)),
    ];
  }
  const s = String(color || '').trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16) / 255,
        parseInt(hex[1] + hex[1], 16) / 255,
        parseInt(hex[2] + hex[2], 16) / 255,
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255,
      ];
    }
  }
  return [0.98, 0.45, 0.09];
}

function resolveSlot(slot) {
  if (typeof slot === 'number' && Number.isFinite(slot)) {
    return Math.max(0, Math.min(ATLAS_SLOTS - 1, Math.round(slot)));
  }
  const key = String(slot || '').toLowerCase();
  return SLOT_BY_NAME[key] ?? 0;
}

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

function drawSpriteAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);

  const drawSlot = (slotIdx, drawGlyph) => {
    const cx = slotIdx * SLOT_SIZE + SLOT_SIZE * 0.5;
    const cy = SLOT_SIZE * 0.5;
    ctx.save();
    ctx.translate(cx, cy);

    // Outer dark rim (R=0, G=0, B=0) + inner badge mask (R=255, G=0, B=0)
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 22.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff0000';
    ctx.fill();

    // White vector glyph (R=255, G=255, B=255)
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawGlyph(ctx);

    ctx.restore();
  };

  // 0: facility (cross)
  drawSlot(0, (g) => {
    g.fillRect(-3.8, -12, 7.6, 24);
    g.fillRect(-12, -3.8, 24, 7.6);
  });

  // 1: flame (fire)
  drawSlot(1, (g) => {
    g.beginPath();
    g.moveTo(0, -14.5);
    g.bezierCurveTo(6.5, -7, 11.5, -1, 10, 6.5);
    g.bezierCurveTo(8.8, 12.5, 4.2, 15, 0, 15);
    g.bezierCurveTo(-5.5, 15, -10.5, 11, -10, 4.5);
    g.bezierCurveTo(-9.6, -1, -5.5, -4, -3.5, -7.5);
    g.bezierCurveTo(-2.5, -4.5, -0.5, -4.5, 0, -14.5);
    g.closePath();
    g.fill();
  });

  // 2: hazard (triangle)
  drawSlot(2, (g) => {
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(13, 10.5);
    g.lineTo(-13, 10.5);
    g.closePath();
    g.fill();
  });

  // 3: gap (diamond)
  drawSlot(3, (g) => {
    g.beginPath();
    g.moveTo(0, -13.5);
    g.lineTo(13.5, 0);
    g.lineTo(0, 13.5);
    g.lineTo(-13.5, 0);
    g.closePath();
    g.fill();
  });

  // 4: population (dot + ring)
  drawSlot(4, (g) => {
    g.beginPath();
    g.arc(0, 0, 7.5, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(0, 0, 12.8, 0, Math.PI * 2);
    g.stroke();
  });

  // 5: travel (clock)
  drawSlot(5, (g) => {
    g.lineWidth = 3.2;
    g.beginPath();
    g.arc(0, 0, 12, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(0, 0.5);
    g.lineTo(5.8, 4.2);
    g.stroke();
  });

  // 6: water (waves)
  drawSlot(6, (g) => {
    g.lineWidth = 3.4;
    for (const y of [-4.5, 4.5]) {
      g.beginPath();
      g.moveTo(-12, y);
      g.quadraticCurveTo(-6, y - 4.5, 0, y);
      g.quadraticCurveTo(6, y + 4.5, 12, y);
      g.stroke();
    }
  });

  // 7: network / gurdwara (star / beacon)
  drawSlot(7, (g) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? 13.5 : 5.2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  });

  return canvas;
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('[gpu-icon-engine] shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createGpuIconEngine(id = 'gev-gpu-icons') {
  let mapRef = null;
  let glRef = null;
  let program = null;
  let vao = null;
  let quadVbo = null;
  let instanceVbo = null;
  let atlasTex = null;
  let uniforms = null;
  let failed = false;
  let enabled = true;
  let dirty = false;
  let totalCount = 0;
  let packedData = new Float32Array(0);

  // layerId -> { packed: Float32Array, items: Array<{ lon, lat, props }>, visible: boolean }
  const layers = new Map();

  function rebuildPacked() {
    let totalFloats = 0;
    for (const rec of layers.values()) {
      if (rec.visible && rec.packed.length > 0) totalFloats += rec.packed.length;
    }
    totalCount = Math.floor(totalFloats / FLOATS_PER_INSTANCE);
    if (totalCount === 0) {
      packedData = new Float32Array(0);
    } else {
      packedData = new Float32Array(totalFloats);
      let offset = 0;
      for (const rec of layers.values()) {
        if (!rec.visible || rec.packed.length === 0) continue;
        packedData.set(rec.packed, offset);
        offset += rec.packed.length;
      }
    }
    dirty = true;
    mapRef?.triggerRepaint?.();
  }

  function setLayerData(layerId, features, opts = {}) {
    const slotIdx = resolveSlot(opts.slot);
    const rgb = parseColor(opts.color);
    const prev = layers.get(layerId);
    const visible = opts.visible !== undefined ? !!opts.visible : (prev ? prev.visible : true);

    if (!Array.isArray(features) || features.length === 0) {
      layers.set(layerId, { packed: new Float32Array(0), items: [], visible });
      rebuildPacked();
      return;
    }

    const tmp = new Float32Array(features.length * FLOATS_PER_INSTANCE);
    const items = [];
    let idx = 0;
    for (let i = 0; i < features.length; i++) {
      const f = features[i];
      const pt = extractPointCoords(f);
      if (!pt) continue;
      const [lon, lat] = pt;
      const [mx, my] = lonLatToMercator(lon, lat);
      tmp[idx++] = mx;
      tmp[idx++] = my;
      tmp[idx++] = rgb[0];
      tmp[idx++] = rgb[1];
      tmp[idx++] = rgb[2];
      tmp[idx++] = slotIdx;
      items.push({ lon, lat, props: f.properties || {} });
    }

    const packed = idx === tmp.length ? tmp : tmp.subarray(0, idx);
    layers.set(layerId, { packed, items, visible });
    rebuildPacked();
  }

  function setLayerVisible(layerId, visible) {
    const rec = layers.get(layerId);
    if (!rec) return;
    const next = !!visible;
    if (rec.visible === next) return;
    rec.visible = next;
    rebuildPacked();
  }

  function setEnabled(bool) {
    enabled = !!bool;
    mapRef?.triggerRepaint?.();
  }

  function pickAt(map, point, radiusPx = 18) {
    if (!enabled || !map || !point) return null;
    const px = Number(point.x ?? point[0]);
    const py = Number(point.y ?? point[1]);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return null;

    let clickLngLat = null;
    try { clickLngLat = map.unproject([px, py]); } catch { return null; }
    if (!clickLngLat || !Number.isFinite(clickLngLat.lng) || !Number.isFinite(clickLngLat.lat)) return null;

    const zoom = typeof map.getZoom === 'function' ? map.getZoom() : 2.0;
    // Generous angular prefilter window to skip distant points in O(1) without calling map.project()
    const degPerTile = 360 / Math.pow(2, Math.max(0, zoom));
    const latWindow = Math.min(90, Math.max(1.0, degPerTile * 0.6));
    const lonWindow = Math.min(180, Math.max(1.5, degPerTile * 0.9));
    const clickLon = clickLngLat.lng;
    const clickLat = clickLngLat.lat;
    const maxDistSq = radiusPx * radiusPx;

    const scanLayer = (layerId) => {
      const rec = layers.get(layerId);
      if (!rec || !rec.visible || rec.items.length === 0) return null;
      let best = null;
      let bestDistSq = maxDistSq;
      for (let i = 0; i < rec.items.length; i++) {
        const it = rec.items[i];
        if (Math.abs(it.lat - clickLat) > latWindow) continue;
        let dLon = Math.abs(it.lon - clickLon);
        if (dLon > 180) dLon = 360 - dLon;
        if (dLon > lonWindow) continue;

        let projected;
        try { projected = map.project([it.lon, it.lat]); } catch { continue; }
        const dx = projected.x - px;
        const dy = projected.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 <= bestDistSq) {
          bestDistSq = d2;
          best = { layerId, props: it.props, lat: it.lat, lon: it.lon };
        }
      }
      return best;
    };

    // Prioritize live-fires over facilities and all other layers
    if (layers.has('live-fires')) {
      const fireHit = scanLayer('live-fires');
      if (fireHit) return fireHit;
    }

    let bestOther = null;
    let bestOtherDistSq = maxDistSq;
    for (const [layerId, rec] of layers.entries()) {
      if (layerId === 'live-fires' || !rec.visible || rec.items.length === 0) continue;
      for (let i = 0; i < rec.items.length; i++) {
        const it = rec.items[i];
        if (Math.abs(it.lat - clickLat) > latWindow) continue;
        let dLon = Math.abs(it.lon - clickLon);
        if (dLon > 180) dLon = 360 - dLon;
        if (dLon > lonWindow) continue;

        let projected;
        try { projected = map.project([it.lon, it.lat]); } catch { continue; }
        const dx = projected.x - px;
        const dy = projected.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 <= bestOtherDistSq) {
          bestOtherDistSq = d2;
          bestOther = { layerId, props: it.props, lat: it.lat, lon: it.lon };
        }
      }
    }
    return bestOther;
  }

  function cleanupGl(gl) {
    if (!gl) return;
    if (atlasTex) { gl.deleteTexture(atlasTex); atlasTex = null; }
    if (instanceVbo) { gl.deleteBuffer(instanceVbo); instanceVbo = null; }
    if (quadVbo) { gl.deleteBuffer(quadVbo); quadVbo = null; }
    if (vao) { gl.deleteVertexArray(vao); vao = null; }
    if (program) { gl.deleteProgram(program); program = null; }
    uniforms = null;
  }

  return {
    id,
    type: 'custom',
    renderingMode: '2d',
    setLayerData,
    setLayerVisible,
    setEnabled,
    pickAt,

    onAdd(map, gl) {
      mapRef = map;
      glRef = gl;
      failed = false;

      if (!gl || typeof gl.createVertexArray !== 'function' || typeof gl.drawArraysInstanced !== 'function') {
        console.warn('[gpu-icon-engine] WebGL2 instancing not available; layer disabled');
        failed = true;
        return;
      }

      const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      const prevActiveTex = gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0);
      const prevTex2d = gl.getParameter(gl.TEXTURE_BINDING_2D);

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
          console.warn('[gpu-icon-engine] program link error:', gl.getProgramInfoLog(prog));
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
          viewport: gl.getUniformLocation(prog, 'u_viewport'),
          atlas: gl.getUniformLocation(prog, 'u_atlas'),
          slots: gl.getUniformLocation(prog, 'u_slots'),
        };

        // Upload 512x64 sprite atlas
        const atlasCanvas = drawSpriteAtlasCanvas();
        atlasTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
        gl.generateMipmap(gl.TEXTURE_2D);

        vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        // Static 4-vertex unit quad (location 0)
        quadVbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
        gl.vertexAttribDivisor(0, 0);

        // Per-instance VBO (locations 1..3)
        instanceVbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
        gl.bufferData(gl.ARRAY_BUFFER, packedData.byteLength > 0 ? packedData : 4, gl.STATIC_DRAW);

        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE_BYTES, 0);
        gl.vertexAttribDivisor(1, 1);

        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.FLOAT, false, STRIDE_BYTES, 8);
        gl.vertexAttribDivisor(2, 1);

        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, STRIDE_BYTES, 20);
        gl.vertexAttribDivisor(3, 1);

        dirty = false;
      } catch (err) {
        console.warn('[gpu-icon-engine] init error:', err?.message || err);
        cleanupGl(gl);
        failed = true;
      } finally {
        gl.bindVertexArray(prevVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, prevTex2d);
        gl.activeTexture(prevActiveTex);
      }
    },

    render(gl, options) {
      if (failed || !enabled || totalCount === 0 || !program || !vao || !instanceVbo || !atlasTex) return;

      const prevProgram = gl.getParameter(gl.CURRENT_PROGRAM);
      const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const prevBuf = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      const prevActiveTex = gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0);
      const prevTex2d = gl.getParameter(gl.TEXTURE_BINDING_2D);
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
          gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
          gl.bufferData(gl.ARRAY_BUFFER, packedData, gl.STATIC_DRAW);
          dirty = false;
        }

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.uniform1i(uniforms.atlas, 0);
        gl.uniform1f(uniforms.slots, ATLAS_SLOTS);

        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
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
        gl.uniform1f(uniforms.zoom, zoom);
        gl.uniform1f(uniforms.dpr, dpr);
        gl.uniform2f(uniforms.viewport, gl.drawingBufferWidth || 1, gl.drawingBufferHeight || 1);

        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, totalCount);
      } finally {
        gl.bindVertexArray(prevVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, prevBuf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, prevTex2d);
        gl.activeTexture(prevActiveTex);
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
      layers.clear();
      packedData = new Float32Array(0);
      totalCount = 0;
      mapRef = null;
      glRef = null;
    },
  };
}
