import { designs } from './pen-designs.js';
import { artifacts } from './pen-artifacts.js';

const TAU = 2 * Math.PI;
const TOP = Math.PI / 2;

const caps = {
  visor: [[0, 4.2], [0.08, 5.05], [0.54, 4.9], [0.91, 3.4], [1, 1.9]],
  dome: [[0, 4.6], [0.1, 5.05], [0.78, 5], [0.92, 4.1], [1, 2.5]],
  armor: [[0, 4.8], [0.08, 5.6], [0.3, 5.6], [0.38, 4.8], [0.88, 4.8], [1, 3.8]],
  crown: [[0, 4.55], [0.08, 5.2], [0.67, 4.3], [0.85, 5.5], [1, 3.25]],
  split: [[0, 4.25], [0.15, 5.35], [0.52, 4.15], [0.9, 5.1], [1, 3.1]],
  orb: [[0, 4.6], [0.14, 5.15], [0.58, 3.2], [0.75, 5], [0.9, 4.9], [1, 2.6]],
  crystal: [[0, 4.5], [0.13, 5.2], [0.53, 5.05], [0.86, 3.65], [1, 1.15]],
  blade: [[0, 4.65], [0.08, 5.15], [0.6, 4.1], [0.94, 4.4], [1, 2.1]],
  shield: [[0, 4.6], [0.15, 5.7], [0.59, 5.65], [0.94, 4.85], [1, 2.8]],
  jet: [[0, 4.55], [0.13, 5.15], [0.62, 4.55], [0.8, 5.2], [1, 2.65]],
};

const clips = {
  arrow: [[0.04, 0.8, 0.22], [0.18, 1.35, 1], [0.29, 0.87, 1.17], [0.9, 0.77, 1.1], [0.98, 1.03, 0]],
  wire: [[0.05, 0.35, 0.15], [0.2, 0.48, 1], [0.86, 0.5, 1.15], [0.96, 0.76, 0]],
  plate: [[0.02, 0.75, 0.25], [0.13, 1.67, 0.7], [0.82, 1.55, 0.9], [0.93, 0.82, 0.64], [1, 0.57, 0]],
  loop: [[0.035, 0.48, 0.22], [0.18, 0.62, 1.28], [0.83, 0.57, 1.29], [0.94, 0.8, 0]],
  hook: [[0.01, 0.5, 0.15], [0.12, 0.67, 1.4], [0.73, 0.96, 1.52], [0.92, 1.12, 0.72], [1, 0.72, 0]],
  blade: [[0.03, 0.28, 0.12], [0.21, 0.85, 0.75], [0.83, 1.69, 1.22], [0.97, 1.12, 0]],
  split: [[0.04, 0.35, 0.18], [0.18, 0.55, 1], [0.78, 0.82, 0.83], [0.94, 0.57, 0]],
};

const nibs = {
  needle: [[91, 3.2], [95, 1.4], [99, 0.87], [100, 0.46]],
  ball: [[91, 3.55], [94, 2.85], [98.3, 0.76], [100, 0.54]],
  bolt: [[91, 3.9], [94, 3.2], [96, 2.1], [99, 0.9], [100, 0.56]],
  cone: [[91, 3.55], [97, 1.4], [99.3, 0.73], [100, 0.48]],
  fountain: [[91, 2.6], [93.5, 3.1], [97, 2.25], [100, 0.48]],
  blade: [[91, 3.65], [95, 2.3], [100, 0.45]],
};

const gripNames = {
  fluted: { count: 4, radial: true }, ribbed: { count: 5 }, armored: { count: 3 },
  smooth: { count: 0 }, ringed: { count: 3 }, wrapped: { count: 4, radial: true, twist: true },
  triangular: { count: 2, sides: 3 },
};

// Each relic gets a distinct crown built out of faceted volumes.
const crests = {
  comet: { rings: [[0.48, 0.17, 5.85], [0.7, 0.15, 5.3]], fins: [3, 0.34, 0.89, 7.8], gem: [0.91, 0.13, 3.4] },
  droplet: { rings: [[0.21, 0.08, 5.4]], gem: [0.72, 0.28, 5.85] },
  bastion: { rings: [[0.18, 0.11, 6.2], [0.4, 0.12, 6.45], [0.64, 0.15, 6.1]], fins: [4, 0.41, 0.85, 7.55] },
  crown: { rings: [[0.44, 0.15, 5.75]], fins: [5, 0.49, 0.93, 7.9], gem: [0.88, 0.18, 4.65] },
  wraith: { fins: [2, 0.32, 0.91, 7.45], gem: [0.73, 0.25, 4.75] },
  eclipse: { rings: [[0.64, 0.18, 6.35]], fins: [2, 0.48, 0.83, 7.55], gem: [0.85, 0.17, 5.35] },
  aurora: { rings: [[0.17, 0.13, 5.5]], fins: [3, 0.39, 0.98, 7.9], gem: [0.8, 0.38, 5.2] },
  katana: { rings: [[0.23, 0.11, 6.7]], fins: [2, 0.25, 0.86, 8.1], gem: [0.86, 0.15, 4.85] },
  aegis: { rings: [[0.55, 0.2, 6.4]], fins: [4, 0.43, 0.82, 8.4], gem: [0.88, 0.17, 5] },
  prism: { fins: [3, 0.37, 0.92, 8], gem: [0.82, 0.33, 5.3] },
  orrery: { rings: [[0.25, 0.09, 5.55], [0.53, 0.12, 6.25], [0.82, 0.09, 5.3]], gem: [0.72, 0.36, 5.4] },
  sceptre: { rings: [[0.16, 0.08, 5.6], [0.3, 0.08, 5.95], [0.46, 0.09, 6.45]], fins: [5, 0.5, 0.9, 7.6], gem: [0.86, 0.22, 5.4] },
  spirit: { fins: [3, 0.24, 0.96, 7.45], gem: [0.77, 0.34, 4.8] },
  chimes: { rings: [[0.24, 0.095, 5.7], [0.39, 0.09, 5.55], [0.58, 0.105, 6], [0.74, 0.08, 5.4]], gem: [0.89, 0.17, 4.8] },
  canopy: { rings: [[0.24, 0.11, 5.8]], fins: [5, 0.34, 0.93, 7.4], gem: [0.81, 0.33, 5] },
  star: { rings: [[0.21, 0.12, 5.8]], fins: [4, 0.39, 0.94, 8.35], gem: [0.84, 0.27, 5.4] },
};

const cache = new Map();
const MAX_MESHES = 48;

export function penMesh(p, low = false) {
  const { id, length, width, loss } = p.spec;
  const capless = !!p.capless;
  const tier = p.tier === 'mythic' || p.tier === 'epic' ? p.tier : 'standard';
  const L = length - (capless ? loss : 0);
  const key = [id, tier, capless, L, width, low].join('/');
  let mesh = cache.get(key);
  if (!mesh) {
    mesh = buildMesh(designs[id], tier, capless, L, width, low);
    if (cache.size >= MAX_MESHES) cache.delete(cache.keys().next().value);
  }
  cache.delete(key);
  cache.set(key, mesh);
  return mesh;
}

function buildMesh(design, tier, capless, L, W, low) {
  const vertices = [], faces = [];
  const rare = tier === 'mythic', ornate = tier !== 'standard';
  const designId=Object.keys(designs).find(id=>designs[id]===design),artifact=rare?artifacts[designId]:null;
  const [body, trim, dark, accent] = design.colors;
  const [epicBody, epicTrim, capStyle, epicGrip, epicClip] = design.epic;
  const [relicBody, relicTrim, relic] = design.mythic;
  const palette = {
    body: artifact?.body ?? (rare ? relicBody : ornate ? epicBody : body), trim: artifact?.trim ?? (rare ? relicTrim : ornate ? epicTrim : trim),
    dark, accent, ink: dark, glass: body, grip: rare ? relicBody : dark,
    nib: 0xa6adbb, seat: 0xffffff, rune: ornate && !rare ? 0xffebc2 : accent, emit: artifact?.core ?? accent,
  };
  const n = low ? 6 : (design.facets || 10);
  const rScale = W / 10;
  const seam = 100 - design.capLength;
  const gripEnd = capless ? 92 : seam + 0.35;
  const gripStart = (capless ? 71 : seam - 16) + (rare ? 2 : 0);
  const [tail, baseShoulder, baseWaist, nose] = artifact?.profile ?? design.body;
  const shoulder = baseShoulder + (rare ? 0.52 : ornate ? 0.24 : 0);
  const waist = baseWaist + (rare ? 0.32 : ornate ? 0.18 : 0);
  const ribs = gripNames[ornate ? epicGrip : design.grip];

  function vertex(x, y, z) {
    const i = vertices.length / 3;
    vertices.push(L * (x / 100 - 0.5), y * rScale, z * rScale);
    return i;
  }

  function face(ids, material) {
    const [a, b, c] = ids.map(i => i * 3);
    const ux = vertices[b] - vertices[a], uy = vertices[b + 1] - vertices[a + 1], uz = vertices[b + 2] - vertices[a + 2];
    const vx = vertices[c] - vertices[a], vy = vertices[c + 1] - vertices[a + 1], vz = vertices[c + 2] - vertices[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!len) return;
    let x = 0, y = 0, z = 0;
    for (const i of ids) {
      x += vertices[i * 3]; y += vertices[i * 3 + 1]; z += vertices[i * 3 + 2];
    }
    return { ids, material, nx: nx / len, ny: ny / len, nz: nz / len, x: x / ids.length, y: y / ids.length, z: z / ids.length };
  }

  function addFace(ids, material) {
    const f = face(ids, material);
    if (f) faces.push(f);
    return f;
  }

  function loft(rings, material, skip, panel) {
    const count = rings[0].length;
    addFace([...rings[0]].reverse(), material);
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k];
      for (let j = 0; j < count; j++) {
        if (skip?.(k, j)) continue;
        const next = (j + 1) % count;
        const f = addFace([a[j], a[next], b[next], b[j]], material);
        if (f) panel?.(k, j, f);
      }
    }
    addFace(rings.at(-1), material);
  }

  function tube(profile, material, sides = n, skip, panel) {
    const rings = profile.map(([x, radius]) => Array.from({ length: sides }, (_, j) => {
      const a = TOP + TAU * (j + 0.5) / sides;
      return vertex(x, radius * Math.cos(a), radius * Math.sin(a));
    }));
    loft(rings, material, skip, panel);
  }

  // A solid swept clip or fin with a radial offset from the central barrel.
  function rail(profile, material, a, thickness = 0.65, offset = 0) {
    const rings = profile.map(([x, r, w, twist = 0]) => {
      const ca = Math.cos(a + twist), sa = Math.sin(a + twist);
      return [
        [r + thickness / 2, offset + w], [r - thickness / 2, offset + w],
        [r - thickness / 2, offset - w], [r + thickness / 2, offset - w],
      ].map(([rho, t]) => vertex(x, rho * ca - t * sa, rho * sa + t * ca));
    });
    loft(rings, material);
  }

  function band(x, span, r, material) {
    const rings = low
      ? [[x, r], [x + span, r]]
      : [[x, r - 0.3], [x + span * 0.25, r], [x + span * 0.75, r], [x + span, r - 0.3]];
    tube(rings, material);
  }

  const windowed = !ornate && design.window;
  const outer = [
    [0, tail * 0.74], [3, tail], [12, shoulder],
    [19, shoulder], [39, waist], [54, waist], [gripStart, nose * 0.93],
  ];
  if (windowed) {
    tube([[12, 2], [22, 2.3], [49, 1.55], [56, 2.3], [gripStart, 1.9]], 'ink', 6);
    tube([[19, shoulder - 0.27], [54, waist - 0.29]], 'glass', n, (k, j) => j < n - 2);
  }
  // A luminous physical core and surrounding ribs give transparent artifacts depth.
  if(artifact?.transmission){
    tube([[10,.8],[16,1.8],[30,1.2],[45,1.9],[54,1.0],[gripStart,0.7]],'emit',low?4:6);
    for(const at of [19,38,53])band(at,1.2,2.45,'trim');
  }
  const barrelPanels = new Map();
  tube(outer, 'body', n,
    windowed ? (k, j) => (k === 4 || k === 5) && (j === n - 1 || j === n / 2 - 1) : undefined,
    ornate ? (k, j, panel) => {
      if ((k === 4 || k === 5) && (j === n - 1 || j === n / 2 - 1)) barrelPanels.set(k * n + j, panel);
    } : undefined,
  );
  band(6.4, 2.4, Math.max(tail, (shoulder + tail) / 2) + 0.45, 'seat');
  band(9.2, 0.88, shoulder + 0.16, 'trim');
  band(gripStart - 1.2, 1.8, nose + 0.24, 'trim');

  if (ornate) {
    band(14, 2.2, shoulder + 0.78, rare ? 'emit' : 'accent');
    if (rare) {
      band(18, 1.4, shoulder + 0.37, 'trim');
      band(gripStart - 4, 1.8, nose + 0.55, 'emit');
    }
  }

  if(artifact){
    const {style,count,span:[a,b],reach}=artifact;
    const end=Math.min(b,gripStart-1),start=Math.min(a,end-8),mid=(start+end)/2;
    if(style==='rings'||style==='chimes'){
      for(let i=0;i<count;i++){const x=start+i*(end-start)/count;band(x,style==='chimes'?2.4:1.4,reach-(style==='chimes'?i*.22:0),i===0?'emit':'trim');}
    }else{
      for(let i=0;i<count;i++){
        const angle=TOP+TAU*i/count;
        const twist=style==='spiral'?1.5:style==='branches'?.75:0;
        const wide=style==='armor'?1.55:style==='blade'?1.18:style==='crown'?1.02:.65;
        rail([[start,Math.min(shoulder,reach)-.15,.28],[mid,reach,wide,twist*.5],[end,Math.min(nose,reach),.30,twist]],style==='spiral'||style==='prism'?'emit':'trim',angle,style==='armor'?1.1:.65);
        if(!low&&(style==='branches'||style==='fins'||style==='crown'))rail([[start+3,shoulder,.24],[mid-1,reach-.45,.5,.42],[end-4,nose,.2,.15]],'emit',angle,.35);
      }
    }
  }
  const gripRadius = nose * 0.92;
  tube([[gripStart, gripRadius], [gripStart + 2.2, gripRadius + 0.3], [gripEnd - 2.3, gripRadius - 0.15], [gripEnd, gripRadius - 0.55]], 'grip', ribs.sides || n);
  if (ribs.radial) {
    for (let i = 0; i < ribs.count; i++) {
      const profile = ribs.twist
        ? [[gripStart + 2.7, gripRadius, 0.76], [(gripStart + gripEnd) / 2, gripRadius + 0.14, 0.76, 0.36],
          [gripEnd - 2.6, gripRadius - 0.04, 0.72, 0.73]]
        : [[gripStart + 2.7, gripRadius, 0.62], [gripEnd - 2.6, gripRadius - 0.04, 0.46]];
      rail(profile, 'trim', TOP + TAU * i / ribs.count, 0.45);
    }
  } else {
    for (let i = 0; i < ribs.count; i++) {
      const x = gripStart + 2.9 + i * (gripEnd - gripStart - 5) / ribs.count;
      if (low) tube([[x, gripRadius + 0.31], [x + 0.74, gripRadius + 0.31]], i % 2 ? 'body' : 'dark', ribs.sides || n);
      else band(x, 0.98, gripRadius + 0.64, i % 2 ? 'body' : 'dark');
    }
  }

  if (capless) {
    const nibSides = design.nib === 'fountain' || design.nib === 'blade' ? 4 : n;
    tube(nibs[design.nib], 'nib', nibSides);
    band(91, 1.3, gripRadius + 0.45, rare ? 'emit' : 'trim');
    if (design.nib === 'fountain') {
      rail([[93, 2.97, 0.14], [97.4, 1.92, 0.11]], 'dark', TOP, 0.13);
    }
  } else {
    const cap = ornate ? capStyle : design.cap;
    const capSides = cap === 'crystal' || cap === 'blade' ? 6 : n;
    const start = seam, span = 100 - start;
    const onCap = x => start + x * span;
    tube(caps[cap].map(([t, r]) => [onCap(t), r + (rare ? 0.14 : 0)]), 'body', capSides);
    band(start, 1.9, 5.45, 'trim');
    if (ornate) band(start + 2.2, 1.15, 5.43, rare ? 'emit' : 'accent');

    const clip = ornate ? epicClip : design.clip;
    const clipProfile = clips[clip].map(([t, w, z]) => [onCap(t * 0.83 + 0.045), 4.68 + z, w]);
    if (clip === 'loop' || clip === 'split') {
      for (const side of [-1, 1]) rail(clipProfile, 'trim', TOP, 0.54, side * 0.79);
    } else rail(clipProfile, 'trim', TOP, clip === 'plate' ? 0.85 : 0.61);

    if (rare) {
      const { rings, fins, gem } = crests[relic];
      for (const [at, length, r] of rings || []) band(onCap(at), onCap(length) - start, r, 'trim');
      if (fins) {
        const [count, begin, end, reach] = fins;
        for (let j = 0; j < count; j++) {
          const a = TOP + 0.38 + TAU * j / count;
          rail([[onCap(begin), 4.4, 0.46], [onCap(begin * 0.6 + end * 0.4), reach, 0.96], [onCap(end), 4.65, 0.32]], 'trim', a, 0.82);
        }
      }
      if (gem) {
        const [at, length, radius] = gem;
        tube([[onCap(at - length * 0.55), 3.4], [onCap(at), radius], [onCap(Math.min(1, at + length * 0.6)), 0.72]], 'emit', 6);
      }
    }
  }

  if (ornate) {
    // Engraving follows the appropriate angular face, so it rolls and is occluded with the barrel.
    const symbol = design.rune.split('/').map(stroke => stroke.split(' ').map(pair => [...pair].map(Number)));
    const marks = low ? [29, 43, 50] : [23, 29, 35, 43, 50];
    const sides = rare ? [0, Math.floor(n / 2)] : [0];
    for (const side of sides) {
      const a = TOP + TAU * side / n;
      const ca = Math.cos(a), sa = Math.sin(a);
      const j = (side + n - 1) % n;
      for (const x of marks) {
        const panel = barrelPanels.get((x < 39 ? 4 : 5) * n + j);
        panel.decals ??= [];
        function point(u, v) {
          const axial = x + u * 0.37;
          const surface = (waist + (axial < 39 ? (shoulder - waist) * (39 - axial) / 20 : 0)) * Math.cos(Math.PI / n);
          const t = (v - 3) * 0.33;
          return vertex(axial, surface * ca - t * sa, surface * sa + t * ca);
        }
        for (const path of symbol) for (let j = 1; j < path.length; j++) {
          const [u, v] = path[j - 1], [s, t] = path[j];
          const h = 0.18;
          const du = s - u, dv = t - v, d = Math.hypot(du, dv);
          if (!d) continue;
          const ax = h * -dv / d, ay = h * du / d;
          const ids = [point(u + ax, v + ay), point(s + ax, t + ay), point(s - ax, t - ay), point(u - ax, v - ay)];
          const decal = face(ids, rare ? 'emit' : 'rune');
          if (decal) panel.decals.push(decal);
        }
      }
    }
  }
  return { vertices: new Float32Array(vertices), faces, palette, L, W, tier, designId };
}
