#!/usr/bin/env node
/**
 * HD Stylized Low-Poly GLB Asset Generator for "Seed to Forest"
 * Keeps exact filenames, metric units (+Y up, pivot at y=0), and vertex colors,
 * while upgrading geometric articulation, faceted silhouettes, and color richness.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from '../node_modules/three/build/three.module.js';
import { mergeGeometries } from '../node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MODELS_DIR = path.join(ROOT, 'public/assets/models');
const MANIFEST_PATH = path.join(ROOT, 'public/assets/data/manifest.json');

// Deterministic PRNG
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = makeRng(202612);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const mixCol = (c0, c1, t) => [
  lerp(c0[0], c1[0], t),
  lerp(c0[1], c1[1], t),
  lerp(c0[2], c1[2], t),
];

function makeGeom(verts, indices, colors) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(verts.length * 3);
  const col = new Float32Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) {
    pos[i * 3] = verts[i][0];
    pos[i * 3 + 1] = verts[i][1];
    pos[i * 3 + 2] = verts[i][2];
    col[i * 3] = clamp(colors[i][0] / 255, 0, 1);
    col[i * 3 + 1] = clamp(colors[i][1] / 255, 0, 1);
    col[i * 3 + 2] = clamp(colors[i][2] / 255, 0, 1);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(indices);
  const nonIdx = g.toNonIndexed();
  g.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function mergeAll(geoms) {
  const clean = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  merged.computeVertexNormals();
  return merged;
}

// Faceted tube along 3D path
function tube(pts, radii, sides, c0, c1, flare = 0) {
  const n = pts.length;
  const V = [];
  const C = [];
  const F = [];
  let prevN = null;

  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    const T = new THREE.Vector3(
      pNext[0] - pPrev[0],
      pNext[1] - pPrev[1],
      pNext[2] - pPrev[2]
    ).normalize();

    let N;
    if (!prevN) {
      const ref = Math.abs(T.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
      N = new THREE.Vector3().crossVectors(T, ref).normalize();
    } else {
      N = prevN.clone().addScaledVector(T, -prevN.dot(T)).normalize();
    }
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    prevN = N;

    const t = n > 1 ? i / (n - 1) : 0;
    const baseCol = mixCol(c0, c1, t);

    for (let k = 0; k < sides; k++) {
      const ang = (2 * Math.PI * k) / sides;
      const ridge = flare > 0 && i === 0 ? 1 + flare * (k % 2 === 0 ? 0.35 : -0.1) : 1;
      const r = Math.max(1e-4, radii[i] * ridge);
      const vx = pts[i][0] + r * (Math.cos(ang) * N.x + Math.sin(ang) * B.x);
      const vy = pts[i][1] + r * (Math.cos(ang) * N.y + Math.sin(ang) * B.y);
      const vz = pts[i][2] + r * (Math.cos(ang) * N.z + Math.sin(ang) * B.z);
      V.push([vx, vy, vz]);
      const shade = 0.88 + 0.18 * (k % 2);
      C.push([baseCol[0] * shade, baseCol[1] * shade, baseCol[2] * shade]);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k;
      const b = i * sides + ((k + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      F.push(a, b, c, b, d, c);
    }
  }

  // Caps
  const addCap = (idx, start) => {
    const ctr = V.length;
    V.push([...pts[idx]]);
    C.push([...C[idx * sides]]);
    for (let k = 0; k < sides; k++) {
      const r0 = idx * sides + k;
      const r1 = idx * sides + ((k + 1) % sides);
      if (start) F.push(ctr, r1, r0);
      else F.push(ctr, r0, r1);
    }
  };
  addCap(0, true);
  addCap(n - 1, false);

  return makeGeom(V, F, C);
}

// Crisp veined sculpted low-poly leaf (double-sided)
function leaf(base, yaw, pitch, length, width, droop, c0, c1, nu = 8, nv = 5, fold = 0.28, wp = 0.72) {
  const V = [];
  const C = [];
  const F = [];
  let x = 0;
  let y = 0;
  const step = length / (nu - 1);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);

  for (let i = 0; i < nu; i++) {
    const t = i / (nu - 1);
    if (i > 0) {
      const ang = pitch - droop * t;
      x += step * Math.cos(ang);
      y += step * Math.sin(ang);
    }
    const w = width * Math.max(Math.pow(Math.abs(Math.sin(Math.PI * t)), wp), 0.04);
    for (let j = 0; j < nv; j++) {
      const s = -1 + (2 * j) / (nv - 1);
      const midRibDip = Math.abs(s) === 0 ? -w * 0.08 : Math.abs(s) * w * fold;
      const lx = x;
      const ly = y + midRibDip;
      const lz = s * w;
      V.push([
        base[0] + lx * cy + lz * sy,
        base[1] + ly,
        base[2] - lx * sy + lz * cy,
      ]);
      const col = mixCol(c0, c1, t);
      const veinBoost = Math.abs(s) < 0.01 ? 1.12 : 1 - 0.14 * Math.abs(s);
      C.push([col[0] * veinBoost, col[1] * veinBoost, col[2] * veinBoost]);
    }
  }

  for (let i = 0; i < nu - 1; i++) {
    for (let j = 0; j < nv - 1; j++) {
      const a = i * nv + j;
      const b = a + 1;
      const c = a + nv;
      const d = c + 1;
      F.push(a, c, b, b, c, d);
      F.push(a, b, c, b, d, c); // double-sided
    }
  }
  return makeGeom(V, F, C);
}

// Sculpted faceted foliage / boulder icosphere with rich directional vertical color gradient
function blob(center, radius, colorTop, colorBot, squash = 0.82, detail = 2, jitter = 0.22) {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  const posAttr = ico.attributes.position;
  // Weld perturbation deterministically by rounded position so shared vertices stay seamless
  const noiseMap = new Map();
  const V = [];
  const C = [];
  const F = [];

  for (let i = 0; i < posAttr.count; i++) {
    const ox = posAttr.getX(i);
    const oy = posAttr.getY(i);
    const oz = posAttr.getZ(i);
    const key = `${Math.round(ox * 1000)},${Math.round(oy * 1000)},${Math.round(oz * 1000)}`;
    if (!noiseMap.has(key)) {
      noiseMap.set(key, 1 + (rng() * 2 - 1) * jitter);
    }
    const k = noiseMap.get(key);
    V.push([
      center[0] + ox * radius * k,
      center[1] + oy * radius * squash * k,
      center[2] + oz * radius * k,
    ]);
    const hMix = clamp((oy + 1) * 0.5, 0, 1);
    const col = mixCol(colorBot, colorTop, Math.pow(hMix, 0.85));
    const tint = (rng() - 0.5) * 14;
    C.push([col[0] + tint, col[1] + tint, col[2] + tint]);
    F.push(i);
  }
  ico.dispose();
  return makeGeom(V, F, C);
}

// Jagged star-edged low-poly pine tier (HD stylized conifer whorl)
function pineTier(yBase, rBottom, rTop, height, points = 11, cBot, cTop) {
  const V = [];
  const C = [];
  const F = [];
  const ringCount = points * 2;

  for (let k = 0; k < ringCount; k++) {
    const ang = (2 * Math.PI * k) / ringCount;
    const isOuter = k % 2 === 0;
    const r = rBottom * (isOuter ? 1.0 + (rng() - 0.5) * 0.14 : 0.68);
    const yDip = isOuter ? -0.14 : 0.08;
    V.push([Math.cos(ang) * r, yBase + yDip, Math.sin(ang) * r]);
    const col = isOuter ? mixCol(cBot, cTop, 0.25) : cBot;
    C.push(col);
  }
  for (let k = 0; k < ringCount; k++) {
    const ang = (2 * Math.PI * k) / ringCount;
    const isOuter = k % 2 === 0;
    const r = Math.max(0.01, rTop * (isOuter ? 1.0 : 0.72));
    V.push([Math.cos(ang) * r, yBase + height, Math.sin(ang) * r]);
    C.push(cTop);
  }

  for (let k = 0; k < ringCount; k++) {
    const a = k;
    const b = (k + 1) % ringCount;
    const c = ringCount + k;
    const d = ringCount + ((k + 1) % ringCount);
    F.push(a, b, c, b, d, c);
  }
  // Bottom cap
  const botCenter = V.length;
  V.push([0, yBase + 0.05, 0]);
  C.push([cBot[0] * 0.72, cBot[1] * 0.72, cBot[2] * 0.72]);
  for (let k = 0; k < ringCount; k++) {
    F.push(botCenter, (k + 1) % ringCount, k);
  }
  // Top cap
  const topCenter = V.length;
  V.push([0, yBase + height + 0.06, 0]);
  C.push([cTop[0] * 1.1, cTop[1] * 1.1, cTop[2] * 1.1]);
  for (let k = 0; k < ringCount; k++) {
    F.push(topCenter, ringCount + k, ringCount + ((k + 1) % ringCount));
  }
  return makeGeom(V, F, C);
}

// Sculpted HD teardrop seed half with ridge shading + glowing pale embryo core
function seedHalf(h, a = 0.021, b = 0.0125, c = 0.0115, nt = 16, nph = 12) {
  const V = [];
  const C = [];
  const F = [];

  for (let i = 0; i <= nt; i++) {
    const th = (Math.PI * i) / nt;
    const taper = 1 + 0.18 * Math.cos(th); // slight teardrop point on one end
    for (let j = 0; j <= nph; j++) {
      const ph = (Math.PI * j) / nph;
      const ridge = 1 + 0.04 * Math.sin(ph * 6);
      const x = a * Math.cos(th);
      const y = b * Math.sin(th) * Math.cos(ph) * taper * ridge;
      const z = h * c * Math.sin(th) * Math.sin(ph) * taper;
      V.push([x, y, z]);
      const col = mixCol([92, 54, 28], [148, 96, 52], j / nph);
      C.push(col);
    }
  }
  for (let i = 0; i < nt; i++) {
    for (let j = 0; j < nph; j++) {
      const p = i * (nph + 1) + j;
      const q = p + 1;
      const r = p + nph + 1;
      const s = r + 1;
      if (h > 0) F.push(p, r, q, q, r, s);
      else F.push(p, q, r, q, s, r);
    }
  }
  const shell = makeGeom(V, F, C);

  // Inner pale golden-sage flat cap with glowing center
  const ring = [];
  for (let i = 0; i <= nt; i++) {
    const th = (Math.PI * i) / nt;
    const taper = 1 + 0.18 * Math.cos(th);
    ring.push([a * Math.cos(th), b * Math.sin(th) * taper, 0]);
  }
  for (let i = nt - 1; i > 0; i--) {
    const th = (Math.PI * i) / nt;
    const taper = 1 + 0.18 * Math.cos(th);
    ring.push([a * Math.cos(th), -b * Math.sin(th) * taper, 0]);
  }
  const cV = [[0, 0, -h * 0.0012], ...ring];
  const cC = [[235, 245, 165], ...ring.map(() => [212, 224, 152])];
  const cF = [];
  for (let i = 0; i < ring.length; i++) {
    const n1 = 1 + i;
    const n2 = 1 + ((i + 1) % ring.length);
    if (h > 0) cF.push(0, n2, n1);
    else cF.push(0, n1, n2);
  }
  const cap = makeGeom(cV, cF, cC);
  return mergeAll([shell, cap]);
}

// Pure-Node binary GLB serializer (single mesh, POSITION + NORMAL + COLOR_0 float32)
function exportGlb(name, geom) {
  const pos = geom.attributes.position.array;
  const nor = geom.attributes.normal.array;
  const col = geom.attributes.color.array;
  const vCount = geom.attributes.position.count;

  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);

  const posBuf = Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength);
  const norBuf = Buffer.from(nor.buffer, nor.byteOffset, nor.byteLength);
  const colBuf = Buffer.from(col.buffer, col.byteOffset, col.byteLength);

  const pad4 = (buf) => {
    const rem = buf.length % 4;
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
  };

  const binChunk = pad4(Buffer.concat([posBuf, norBuf, colBuf]));

  const gltf = {
    asset: { version: '2.0', generator: 'Seed-to-Forest HD Low-Poly Builder' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [
      {
        name,
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
            mode: 4,
          },
        ],
      },
    ],
    buffers: [{ byteLength: binChunk.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBuf.length, target: 34962 },
      { buffer: 0, byteOffset: posBuf.length, byteLength: norBuf.length, target: 34962 },
      { buffer: 0, byteOffset: posBuf.length + norBuf.length, byteLength: colBuf.length, target: 34962 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: vCount,
        type: 'VEC3',
        min: [bb.min.x, bb.min.y, bb.min.z],
        max: [bb.max.x, bb.max.y, bb.max.z],
      },
      { bufferView: 1, componentType: 5126, count: vCount, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: vCount, type: 'VEC3' },
    ],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jRem = jsonBuf.length % 4;
  if (jRem !== 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - jRem, 0x20)]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  const outPath = path.join(MODELS_DIR, `${name}.glb`);
  const outBuf = Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binChunk]);
  fs.writeFileSync(outPath, outBuf);

  const info = {
    name,
    file: `models/${name}.glb`,
    triangles: Math.floor(vCount / 3),
    size_m: {
      x: Number(size.x.toFixed(3)),
      y: Number(size.y.toFixed(3)),
      z: Number(size.z.toFixed(3)),
    },
    bytes: outBuf.length,
  };
  geom.dispose();
  console.log(`Built HD ${name}.glb -> ${info.triangles} tris, ${(info.bytes / 1024).toFixed(1)} KB`);
  return info;
}

const meta = [];
const reg = (name, geom) => meta.push(exportGlb(name, geom));

// 1-3. HD Seed halves & whole
reg('seed_half_a', seedHalf(+1));
reg('seed_half_b', seedHalf(-1));
reg('seed_whole', mergeAll([seedHalf(+1), seedHalf(-1)]));

// 4. HD Roots (tap root + 14 branching lateral rootlets)
{
  const parts = [
    tube(
      [[0, 0, 0], [0.014, -0.1, 0.006], [-0.012, -0.25, 0.012], [0.01, -0.4, -0.008], [0.018, -0.52, -0.012]],
      [0.015, 0.012, 0.0085, 0.005, 0.0018],
      7,
      [232, 212, 172],
      [188, 160, 114]
    ),
  ];
  for (let k = 0; k < 12; k++) {
    const y0 = -0.045 - 0.038 * k;
    const ang = k * 2.39996;
    const L = 0.34 - 0.02 * k;
    const dir = new THREE.Vector3(Math.cos(ang), -0.34 - 0.02 * (k % 3), Math.sin(ang)).normalize();
    const pts = [0, 0.3, 0.65, 1].map((t) => [
      dir.x * L * t + Math.sin(t * 3 + k) * 0.014,
      y0 + dir.y * L * t - 0.055 * t * t,
      dir.z * L * t + Math.cos(t * 3 + k) * 0.014,
    ]);
    parts.push(tube(pts, [0.006, 0.0045, 0.0028, 0.001], 6, [228, 206, 166], [178, 152, 108]));
    // Tertiary root fork
    if (k < 7) {
      const forkBase = pts[2];
      const fAng = ang + (k % 2 === 0 ? 0.65 : -0.65);
      const fPts = [0, 0.5, 1].map((t) => [
        forkBase[0] + Math.cos(fAng) * 0.11 * t,
        forkBase[1] - 0.07 * t,
        forkBase[2] + Math.sin(fAng) * 0.11 * t,
      ]);
      parts.push(tube(fPts, [0.0028, 0.0018, 0.0008], 5, [214, 192, 150], [172, 146, 102]));
    }
  }
  reg('roots', mergeAll(parts));
}

// 5. HD Seedling (curved stem + veined cotyledons + unfolding central sprout leaves)
{
  const stem = tube(
    [[0, 0, 0], [0.005, 0.042, 0.002], [0.015, 0.088, 0.003], [0.022, 0.132, 0]],
    [0.0044, 0.0038, 0.0032, 0.0024],
    7,
    [184, 218, 118],
    [136, 198, 86]
  );
  const top = [0.022, 0.132, 0];
  reg(
    'seedling',
    mergeAll([
      stem,
      leaf(top, 0.08, 0.36, 0.052, 0.025, 0.68, [104, 182, 66], [176, 232, 98], 8, 5, 0.32),
      leaf(top, Math.PI - 0.08, 0.36, 0.052, 0.025, 0.68, [104, 182, 66], [176, 232, 98], 8, 5, 0.32),
      leaf([top[0], top[1] + 0.008, top[2]], Math.PI * 0.5, 0.92, 0.036, 0.016, 0.38, [86, 168, 58], [156, 218, 92], 7, 5, 0.28),
      leaf([top[0], top[1] + 0.008, top[2]], -Math.PI * 0.5, 0.98, 0.032, 0.014, 0.35, [92, 174, 62], [164, 224, 96], 7, 5, 0.28),
    ])
  );
}

// 6. HD Hero Plant (14 sculpted veined leaves + golden-ivory crown bud)
{
  const pathPts = Array.from({ length: 10 }, (_, idx) => {
    const t = idx / 9;
    return [0.034 * Math.sin(t * 2.2), 0.72 * t, 0.022 * Math.cos(t * 3.0) - 0.022];
  });
  const radii = Array.from({ length: 10 }, (_, idx) => lerp(0.014, 0.0042, idx / 9));
  const parts = [tube(pathPts, radii, 7, [106, 154, 68], [134, 198, 86], 0.3)];
  for (let i = 0; i < 12; i++) {
    const t = 0.14 + i * 0.072;
    const p = [0.034 * Math.sin(t * 2.2), 0.72 * t, 0.022 * Math.cos(t * 3.0) - 0.022];
    parts.push(
      leaf(
        p,
        i * 2.39996,
        0.58 - 0.3 * t,
        0.27 - 0.13 * t,
        0.092 - 0.042 * t,
        0.92,
        [48, 118, 42],
        [128, 206, 74],
        8,
        5,
        0.3
      )
    );
  }
  const tip = pathPts[pathPts.length - 1];
  parts.push(
    leaf(tip, 0.5, 1.12, 0.1, 0.042, 0.45, [90, 172, 58], [164, 224, 92], 6, 5),
    blob([tip[0], tip[1] + 0.04, tip[2]], 0.036, [252, 232, 148], [218, 186, 88], 1.1, 1, 0.15)
  );
  reg('plant', mergeAll(parts));
}

// 7. HD Kangkong clump (8 fanning hollow stems + lance leaves)
{
  const parts = [];
  for (let s = 0; s < 8; s++) {
    const yaw = (s * Math.PI * 2) / 8 + (rng() - 0.5) * 0.25;
    const lean = 0.24 + 0.14 * (s % 3);
    const H = 0.54 + 0.14 * (s % 2);
    const pts = Array.from({ length: 7 }, (_, idx) => {
      const t = idx / 6;
      return [
        Math.cos(yaw) * lean * H * t * t * 1.35,
        H * t,
        Math.sin(yaw) * lean * H * t * t * 1.35,
      ];
    });
    const radii = Array.from({ length: 7 }, (_, idx) => lerp(0.01, 0.004, idx / 6));
    parts.push(tube(pts, radii, 6, [142, 188, 102], [110, 178, 78]));
    for (let i = 0; i < 6; i++) {
      const idx = Math.min(6, Math.floor((0.26 + i * 0.13) * 6));
      parts.push(
        leaf(
          pts[idx],
          yaw + (i % 2) * Math.PI + i * 0.55,
          0.62,
          0.17,
          0.052,
          0.84,
          [44, 122, 46],
          [116, 198, 76],
          7,
          3,
          0.24,
          0.58
        )
      );
    }
  }
  reg('kangkong', mergeAll(parts));
}

// 8. HD Grass tuft (15 arching blades with sunlit tips)
{
  const parts = [];
  for (let i = 0; i < 15; i++) {
    const yaw = (i / 15) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const L = 0.16 + rng() * 0.18;
    parts.push(
      leaf(
        [(rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.04],
        yaw,
        1.02 + rng() * 0.34,
        L,
        0.015,
        0.85 + rng() * 0.65,
        [52, 108, 38],
        [164, 212, 82],
        6,
        3,
        0.1
      )
    );
  }
  reg('grass_tuft', mergeAll(parts));
}

// 9. HD Low-Poly Rock (crystalline faceted boulder with subtle moss top)
{
  reg(
    'rock',
    blob([0, 0.055, 0], 0.135, [146, 148, 128], [96, 90, 82], 0.62, 1, 0.26)
  );
}

// 10. HD Bush (6-cluster faceted shrub + tiny warm blossom highlights)
{
  const parts = [
    blob([0.0, 0.32, 0.0], 0.52, [118, 194, 82], [38, 92, 46], 0.78, 2, 0.2),
    blob([0.38, 0.24, 0.14], 0.36, [128, 202, 86], [42, 98, 48], 0.76, 2, 0.2),
    blob([-0.34, 0.26, -0.16], 0.38, [106, 182, 76], [34, 86, 44], 0.78, 2, 0.2),
    blob([0.08, 0.22, -0.4], 0.33, [122, 196, 84], [40, 94, 46], 0.76, 2, 0.2),
    blob([-0.14, 0.44, 0.22], 0.3, [144, 212, 92], [52, 114, 52], 0.78, 1, 0.18),
    blob([0.24, 0.48, -0.06], 0.08, [248, 214, 110], [220, 168, 72], 0.9, 1, 0.12),
    blob([-0.26, 0.4, 0.12], 0.07, [248, 214, 110], [220, 168, 72], 0.9, 1, 0.12),
  ];
  reg('bush', mergeAll(parts));
}

// 11. HD Young Tree (forked sapling + 5 layered faceted canopy clusters)
{
  const tr = tube(
    [[0, 0, 0], [0.025, 0.45, 0], [-0.015, 0.96, 0.02], [0.01, 1.38, 0]],
    [0.052, 0.036, 0.024, 0.01],
    7,
    [118, 84, 58],
    [88, 62, 44],
    0.35
  );
  const br1 = tube([[0, 0.85, 0], [0.28, 1.12, 0.12]], [0.018, 0.008], 5, [106, 76, 52], [86, 62, 44]);
  const br2 = tube([[0, 0.96, 0], [-0.26, 1.22, -0.1]], [0.016, 0.008], 5, [106, 76, 52], [86, 62, 44]);
  reg(
    'tree_young',
    mergeAll([
      tr,
      br1,
      br2,
      blob([0.02, 1.54, 0], 0.56, [132, 212, 88], [46, 108, 50], 0.82, 2, 0.2),
      blob([0.34, 1.18, 0.14], 0.36, [142, 218, 92], [52, 116, 54], 0.78, 1, 0.2),
      blob([-0.32, 1.26, -0.12], 0.38, [122, 198, 82], [44, 102, 48], 0.8, 1, 0.2),
      blob([0.0, 1.82, 0.08], 0.34, [158, 226, 100], [64, 134, 60], 0.8, 1, 0.18),
    ])
  );
}

// 12. HD Broadleaf Tree (flared root buttresses + crooked branches + 10-layer faceted studio crown)
{
  const trunk = [
    [0.0, 0, 0],
    [0.09, 0.95, 0.04],
    [-0.06, 2.0, 0.06],
    [0.02, 3.05, 0.0],
    [0.08, 4.05, -0.02],
  ];
  const parts = [
    tube(trunk, [0.3, 0.21, 0.16, 0.12, 0.065], 8, [104, 72, 48], [78, 54, 38], 0.45),
  ];
  // 4 surface root buttresses
  for (let r = 0; r < 4; r++) {
    const ra = r * 1.57 + 0.35;
    parts.push(
      tube(
        [[Math.cos(ra) * 0.14, 0.55, Math.sin(ra) * 0.14], [Math.cos(ra) * 0.46, 0.02, Math.sin(ra) * 0.46]],
        [0.11, 0.045],
        6,
        [102, 70, 48],
        [82, 56, 38]
      )
    );
  }
  for (let k = 0; k < 6; k++) {
    const ang = k * 1.047 + 0.35;
    const y0 = 2.25 + 0.32 * k;
    const d = new THREE.Vector3(Math.cos(ang), 0.72 + (k % 2) * 0.15, Math.sin(ang)).normalize();
    const p0 = trunk[Math.min(4, 2 + Math.floor(k / 2))];
    const pts = [0, 0.5, 1].map((t) => [
      p0[0] + d.x * 1.65 * t,
      y0 + d.y * 1.65 * t,
      p0[2] + d.z * 1.65 * t,
    ]);
    parts.push(tube(pts, [0.082, 0.052, 0.024], 6, [92, 64, 44], [74, 52, 36]));
    const tip = pts[2];
    const warmShift = (k % 3) * 10;
    parts.push(
      blob(
        [tip[0], tip[1] + 0.35, tip[2]],
        1.12 + 0.16 * (k % 2),
        [124 + warmShift, 206, 84],
        [38, 96, 48],
        0.78,
        2,
        0.22
      )
    );
  }
  parts.push(
    blob([0.1, 4.95, 0], 1.78, [142, 218, 94], [46, 108, 52], 0.8, 2, 0.2),
    blob([-0.4, 5.4, 0.25], 1.15, [164, 232, 104], [58, 128, 58], 0.78, 2, 0.18),
    blob([0.2, 3.5, 0.3], 1.24, [110, 188, 76], [34, 88, 44], 0.72, 2, 0.2)
  );
  reg('tree_broadleaf', mergeAll(parts));
}

// 13. HD Pine Tree (flared trunk + 8 jagged star-tiered evergreen whorls)
{
  const parts = [
    tube(
      [[0, 0, 0], [0.04, 2.4, 0], [0, 5.6, 0.02], [0, 7.2, 0]],
      [0.24, 0.14, 0.05, 0.015],
      8,
      [96, 68, 48],
      [72, 50, 36],
      0.35
    ),
  ];
  for (let i = 0; i < 8; i++) {
    const y = 1.15 + i * 0.82;
    const rBot = 1.85 - i * 0.21;
    const rTop = Math.max(0.03, rBot * 0.18);
    const hTier = 1.38 - i * 0.05;
    const lift = i * 5;
    parts.push(
      pineTier(
        y,
        rBot,
        rTop,
        hTier,
        10,
        [24, 68 + lift, 50],
        [68, 138 + lift, 84]
      )
    );
  }
  reg('tree_pine', mergeAll(parts));
}

// Update manifest model stats (keeping stages, camera, lights, palette untouched!)
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
manifest.models = meta;
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 1));
console.log('Updated manifest.json with HD low-poly model metadata.');
