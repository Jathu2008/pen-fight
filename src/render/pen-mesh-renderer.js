import { penMesh } from './pen-meshes.js';
import { view } from '../runtime.js';
import { drawGpuPen } from './webgl-pen.js';
import {queueScenePen} from './gpu-scene.js';
import { materialProfile,hasTransmission,opticalProfile } from './pen-materials.js';

const slices = new Map();
const MAX_SLICES = 48;
const SLICE_BUDGET = 8 * 1024 * 1024;
let sliceBytes = 0;
const DEG = Math.PI / 180;
const ECONOMY_VIEWS = 16;

function dot(a, x, y, z) { return a[0] * x + a[1] * y + a[2] * z; }

// Model space is writing-axis X, cross-section Y, up Z. The edge hinge is in
// the unrolled pen's desk plane. The third projected coordinate is camera depth.
export function penProjection({
  yaw = 0, elevation = 45, roll = 0, pitch = 0, nx = 1, ny = 0,
  pivotX = 0, pivotY = 0, height = 0,
} = {}) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const ce = Math.cos(elevation * DEG), se = Math.sin(elevation * DEG);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  function point(x, y, z) {
    const cross = y * cr - z * sr;
    const up = y * sr + z * cr + height;
    const out = (x - pivotX) * nx + (cross - pivotY) * ny;
    const shift = (cp - 1) * out + sp * up;
    const tx = x + nx * shift, ty = cross + ny * shift;
    const tz = cp * up - sp * out;
    const across = sa * tx + ca * ty;
    return [ca * tx - sa * ty, se * across - ce * tz, ce * across + se * tz];
  }
  const origin = point(0, 0, 0), a = point(1, 0, 0), b = point(0, 1, 0), c = point(0, 0, 1);
  const rows = origin.map((v, i) => [a[i] - v, b[i] - v, c[i] - v]);
  return { origin, rows };
}

const litMaterials = {
  trim: [0.34, 0.56, 0.41],
  nib: [0.36, 0.57, 0.4],
  body: [0.35, 0.68, 0.18],
  glass: [0.55, 0.58, 0.24],
  dark: [0.49, 0.69, 0.06],
  grip: [0.43, 0.65, 0.08],
  ink: [0.46, 0.58, 0.06],
  accent: [0.43, 0.64, 0.2],
  seat: [0.57, 0.57, 0.21],
  rune: [0.65, 0.42, 0.1],
  emit: [0.82, 0.22, 0.15],
};

function seatColor(p) {
  const color = p.colorAccent;
  return /^#[\da-f]{6}$/i.test(color) ? Number.parseInt(color.slice(1), 16) : 0xd6dcfb;
}

function shade(rgb,gain,white,light,power,alpha=1){
 const tint=light?.tint||[1,1,1],ambient=light?.ambient??1;
 const channel=(n,i)=>Math.max(0,Math.min(255,Math.round((n*gain+white*(255-n))*(.55+.45*ambient)*(.76+.24*tint[i])+255*(power?.[i]||0)*(.12+.28*n/255))));
 return 'rgba('+channel(rgb>>16,0)+','+channel((rgb>>8)&255,1)+','+channel(rgb&255,2)+','+alpha+')';
}

function project(mesh, pose) {
  const { origin, rows: [sx, sy, depth] } = penProjection(pose);
  const source = mesh.vertices, xy = new Float32Array(source.length / 3 * 2);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0, j = 0; i < source.length; i += 3, j += 2) {
    const x = source[i], y = source[i + 1], z = source[i + 2];
    const u = xy[j] = origin[0] + dot(sx, x, y, z);
    const v = xy[j + 1] = origin[1] + dot(sy, x, y, z);
    minX = Math.min(minX, u); minY = Math.min(minY, v);
    maxX = Math.max(maxX, u); maxY = Math.max(maxY, v);
  }
  const visible = [];
  const angle=Number(pose.lightAngle)*DEG;
  const key=Number.isFinite(angle)?[Math.cos(angle)*.65,Math.sin(angle)*.65,.76]:pose.lighting?[...pose.lighting.key,.82]:[-.45,-.61,.65];
  const finishes=Object.create(null),optics=Object.create(null);
  for (const f of mesh.faces) {
    const nz = dot(depth, f.nx, f.ny, f.nz);
    if (nz <= 0.0001) continue;
    const nx = dot(sx, f.nx, f.ny, f.nz), ny = dot(sy, f.nx, f.ny, f.nz);
    const diffuse = Math.max(0, key[0]*nx+key[1]*ny+key[2]*nz);
    const shine = Math.max(0, -0.25 * nx - 0.38 * ny + 0.89 * nz);
    function pigment(part) {
      const [ambient, spread, specular] = litMaterials[part.material];
      const base = part.material === 'seat' ? pose.seat : mesh.palette[part.material];
      let [rough,metal]=finishes[part.material]??=materialProfile(mesh.designId,mesh.tier,part.material);if(part.material==='body'&&pose.finishFrom){rough=pose.finishFrom[0]+(rough-pose.finishFrom[0])*(pose.finishMix??1);metal=pose.finishFrom[1]+(metal-pose.finishFrom[1])*(pose.finishMix??1);}
      const glint=shine**(3+40*(1-rough));
      const charge = part.material === 'emit' && pose.charge
        ? pose.charge * (0.14 + 0.42 * (0.5 + 0.5 * Math.cos(part.x * 0.1 - pose.charge * 9))) : 0;
      const [transmission,ior]=optics[part.material]??=opticalProfile(mesh.designId,mesh.tier,part.material);
      const f0=((ior-1)/(ior+1))**2,fresnel=f0+(1-f0)*(1-nz)**5;
      const reflection=metal*(pose.lighting?.reflect??.25)*(1-rough)*.12+(1-nz)**2*(.025+.035*rough);
      return {ids:part.ids,color:shade(base,(ambient+diffuse*spread)*(1-metal*.12),glint*(specular*(1-rough*.75)+metal*.30)+charge+reflection,pose.lighting,pose.powerLight,1-transmission*(1-fresnel)),translucent:transmission>0};
    }
    visible.push({ ...pigment(f), depth: dot(depth, f.x, f.y, f.z), decals: f.decals?.map(pigment) });
  }
  visible.sort((a, b) => a.depth - b.depth);
  return { xy, visible, minX, minY, maxX, maxY };
}

function paint(c, { xy, visible }, low) {
  c.save();
  c.lineJoin = 'round';
  c.lineWidth = low ? 0.19 : 0.14;
  function polygon({ ids, color,translucent }, stroke) {
    c.beginPath();
    const start = ids[0] * 2;
    c.moveTo(xy[start], xy[start + 1]);
    for (let j = 1; j < ids.length; j++) {
      const i = ids[j] * 2;
      c.lineTo(xy[i], xy[i + 1]);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    // Cover antialias seams between adjacent facets without a full outline.
    if (stroke&&!translucent) {
      c.strokeStyle = color;
      c.stroke();
    }
  }
  for (const f of visible) {
    polygon(f, true);
    if (f.decals) for (const decal of f.decals) polygon(decal, false);
  }
  c.restore();
}

// Reuse tight rasters for settled poses. Moving pens and animated showcases
// always project their meshes at the actual pose, including axial roll.
// Fit actual projected vertices, including ornamental and capless geometry.
export function penPreviewBounds(p,options={}){
 const mesh=penMesh(p,!!options.low),{origin,rows:[sx,sy]}=penProjection({height:mesh.W*.45,...options});
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const v=mesh.vertices;
 for(let i=0;i<v.length;i+=3){const x=origin[0]+dot(sx,v[i],v[i+1],v[i+2]),y=origin[1]+dot(sy,v[i],v[i+1],v[i+2]);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 return {minX,maxX,minY,maxY};
}
// Only gameplay uses projected-size LOD; close-up previews opt into full detail.
export function gameplayMeshLow(p,scale,pixelRatio,economy,quality){
 return !!economy||((quality!=='high')&&p.spec.width*scale*pixelRatio<7);
}
export function drawPenMesh(c, p, options = {}) {
  const low = !!options.low;
  const mesh = penMesh(p, low);
  const pose = { height: mesh.W * 0.45, ...options, seat: seatColor(p) };
  const gpu=options.gpu??view.renderer==='25d';
  if(gpu&&queueScenePen(c,mesh,pose,penProjection(pose),litMaterials))return;
  const draw=(ctx,geo)=>{if(!gpu||!drawGpuPen(ctx,mesh,pose,penProjection(pose),litMaterials))paint(ctx,geo??project(mesh,pose),low);};
  // Tiny velocity-driven pitches used to bypass the entire economy cache.
  // Discard only subpixel excursions on the fallback raster, never an edge tip.
  if(low&&options.cacheRatio&&pose.pivotX==null&&Math.abs(pose.pitch)*mesh.L*options.cacheRatio<.4)pose.pitch=0;
  if (!options.cacheRatio || pose.pitch || pose.charge || (gpu&&hasTransmission(mesh))) {
    draw(c);
    return;
  }
  const ratio = Math.min(low ? 2 : 4, Math.max(1, Math.ceil(options.cacheRatio)));
  // Economy mode reuses neighboring views of the same mesh. Affine correction
  // keeps the writing axis on the exact projected desk angle and avoids raster
  // allocations for each small change in heading.
  let correction = 0;
  if (low) {
    const yaw = pose.yaw || 0, step = 2 * Math.PI / ECONOMY_VIEWS;
    const index = Math.round(yaw / step);
    correction = yaw - index * step;
    pose.yaw = (index % ECONOMY_VIEWS) * step;
    if (!p.capless) pose.roll = Math.round((pose.roll || 0) * 4) / 4;
  }
  const key = [gpu?'gpu':'cpu',p.spec.id, p.tier, mesh.L, mesh.W, !!p.capless, low, ratio, pose.seat, pose.yaw, pose.elevation, pose.roll, pose.height,pose.lighting?.ambient,pose.lighting?.key?.join(','),pose.lighting?.tint?.join(','),pose.lighting?.reflect].join('/');
  let slice = slices.get(key);
  if (!slice) {
    const geo = project(mesh, pose);
    const x = Math.floor(geo.minX) - 1, y = Math.floor(geo.minY) - 1;
    const width = Math.ceil(geo.maxX) - x + 1, height = Math.ceil(geo.maxY) - y + 1;
    const canvas = c.canvas.ownerDocument.createElement('canvas');
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const layer = canvas.getContext('2d');
    layer.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio);
    draw(layer,geo);
    const bytes = canvas.width * canvas.height * 4;
    slice = { canvas, x, y, width, height, bytes };
    while (slices.size && (slices.size >= MAX_SLICES || sliceBytes + bytes > SLICE_BUDGET)) {
      const oldest = slices.keys().next().value;
      sliceBytes -= slices.get(oldest).bytes;
      const stale=slices.get(oldest);slices.delete(oldest);stale.canvas.width=stale.canvas.height=1;
    }
    sliceBytes += bytes;
  }
  slices.delete(key);
  slices.set(key, slice);
  if (correction) {
    c.save();
    const dx = Math.cos(correction), dy = Math.sin(correction);
    const tilt = Math.sin((pose.elevation ?? 45) * DEG);
    c.transform(dx, dy * tilt, -dy / tilt, dx, 0, 0);
  }
  c.drawImage(slice.canvas, slice.x, slice.y, slice.width, slice.height);
  if (correction) c.restore();
}
