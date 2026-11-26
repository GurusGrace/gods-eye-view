// Recognition silhouettes, not depictions of the selected facility's architecture.
// Neutral materials keep these consistent with the aircraft/infrastructure family.
export function markerObjectShapes(kind, accent) {
  const shapes = [];
  const add = (d, fill, stroke = '#23323e', width = .65) => shapes.push({d, fill, stroke, width});
  if (kind === 'facility') {
    add('M9 49 22 54 57 44 44 39Z', '#364550', 'none');
    add('M12 22 23 14 53 14 43 22Z', '#aeb9bf');
    add('M43 22 53 14 53 42 43 50Z', '#7c8d98');
    add('M12 22H43V50H12Z', '#e1e7e9');
    add('M18 23H37V27H18Z', '#c3cdd2', 'none');
    // A modest medical sign; no invented helipad or emergency capability.
    add('M24 15V9H36V15Z', '#e9edef');
    add('M29 10H31V12H33V14H31V16H29V14H27V12H29Z', '#557f89', 'none');
    for (const y of [30,37]) for (const x of [16,25,34]) {
      add(`M${x} ${y}h5v4h-5Z`, '#426373', '#eff4f6', .45);
      add(`M${x+.7} ${y+.5}h3.6v.8h-3.6Z`, '#9eb9c4', 'none');
    }
    add('M23 44H33V50H23Z', '#35515f');
    add('M28 44V50', 'none', '#adbec5', .6);
    add('M20 43H36L34 41H22Z', '#8d9fa9');
    for (const y of [25,32,39]) add(`M46 ${y}l4-3v4l-4 3Z`, '#385665', '#9cabb3', .5);
    add('M10 50H45L48 52H8Z', '#bdc8ce');
  } else if (kind === 'water') {
    add('M5 39 28 30 59 39 35 54Z', '#64818c');
    add('M11 19 42 12 53 19 20 28Z', '#d2dade');
    add('M20 28 53 19 50 42 20 50Z', '#8496a1');
    add('M11 19 20 28V50L8 40Z', '#aebdc4');
    for (const x of [25,34,43]) add(`M${x} 28v14l4-1V27Z`, '#475e6c', '#a5b5bd');
    add('M8 44 17 47M25 51 34 48M45 45 54 42', 'none', '#b5ced5', 1.1);
  } else if (kind === 'network') {
    add('M13 53 31 46 52 53 33 59Z', '#485861', 'none');
    add('M19 51 31 9 44 51M25 32H38M22 43H41M25 32 41 43M38 32 22 43M28 20H35M28 20 38 32M35 20 25 32', 'none', '#d7e0e5', 2);
    add('M31 9V5M31 21V49', 'none', '#aabac3', 1.4);
    add('M20 13 25 11 27 23 22 25ZM38 11 43 13 41 25 36 23Z', '#8c9fa9', '#e4ebef', .8);
  } else if (kind === 'travel') {
    add('M32 8A23 23 0 1 0 32 54A23 23 0 1 0 32 8', '#6d818e', '#e0e8ed', 1);
    add('M31 9A21 21 0 1 0 31 51A21 21 0 1 0 31 9', '#d9e1e5');
    add('M31 14V18M48 30H44M31 47V43M14 30H18', 'none', '#637985', 1.6);
    add('M31 20V30L40 35', 'none', '#273e4b', 2.6);
    add('M31 28a2 2 0 1 0 0 4a2 2 0 1 0 0-4', accent, 'none');
  } else if (kind === 'gap') {
    add('M8 18 24 11 40 16 56 9V47L40 54 24 49 8 56Z', '#c3cfd5');
    add('M24 11 40 16V54L24 49Z', '#8fa3ae');
    add('M14 31 23 27 31 33 43 26 51 28M15 46 27 39 39 42 49 35', 'none', '#657f8d', 1.5);
    add('M24 22 39 22 45 34 38 46 24 44 18 33Z', '#263d4a', '#e3ebef', 1);
    add('M27 27 36 27 39 34 35 40 27 39 24 33Z', 'none', accent, 1.5);
  } else if (kind === 'population') {
    for (const [x,y,r] of [[16,22,5],[47,22,5],[32,16,7]]) {
      add(`M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 -${r*2} 0`, '#ccd7dd');
      add(`M${x-r-3} ${y+12}q${r+3} -10 ${r*2+6} 0l2 15h-${r*2+10}Z`, x===32?'#dce4e9':'#8fa2ae');
    }
  } else if (kind === 'hazard') {
    add('M32 8 58 53H6Z', '#899aa5', '#dce5eb', 1.1);
    add('M32 14 52 49H12Z', '#263d4a', accent, 2.4);
    add('M30 25H34L33 38H31ZM30 42H34V46H30Z', '#edf2f5', 'none');
  } else if (kind === 'flame') {
    add('M33 5C48 20 54 30 49 44C44 58 19 58 14 43C10 30 19 20 23 17C20 27 27 30 28 27C25 19 29 10 33 5Z', '#abbac3', '#e5edf1', 1);
    add('M32 29C40 36 43 41 39 47C35 53 26 50 24 45C22 40 27 34 32 29Z', accent, 'none');
  } else {
    add('M32 9A23 23 0 1 0 32 55A23 23 0 1 0 32 9M16 16 48 48', 'none', '#d3dfe6', 3);
  }
  // Retain the layer/model color as a small key rather than a colored badge.
  add('M24 58H40', 'none', accent, 2);
  return shapes;
}

export function drawMarkerObject(ctx, kind, accent) {
  ctx.save();
  ctx.shadowColor = 'rgba(10, 20, 28, .40)';
  ctx.shadowBlur = 1.4;
  ctx.shadowOffsetY = 1.2;
  for (const {d, fill, stroke, width} of markerObjectShapes(kind, accent)) {
    const path = new Path2D(d);
    if (fill !== 'none') { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke !== 'none') { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(path); }
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
  ctx.restore();
}
