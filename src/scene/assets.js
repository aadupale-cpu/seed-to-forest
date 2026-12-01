import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { assetUrl } from '../data/loadManifest.js';

export const CORE_MODEL_NAMES = [
  'seed_half_a',
  'seed_half_b',
  'seed_whole',
  'roots',
  'seedling',
  'plant',
  'kangkong',
  'grass_tuft',
  'rock',
];

export const FOREST_MODEL_NAMES = [
  'bush',
  'tree_young',
  'tree_broadleaf',
  'tree_pine',
];

export function modelUrl(name) {
  return assetUrl(`models/${name}.glb`);
}

export function textureUrl(filename) {
  return assetUrl(`textures/${filename}`);
}

let corePreloaded = false;
export function preloadCoreModels() {
  if (corePreloaded) return;
  corePreloaded = true;
  for (const name of CORE_MODEL_NAMES) {
    useGLTF.preload(modelUrl(name));
  }
}

let forestPreloaded = false;
export function preloadForestModels() {
  if (forestPreloaded) return;
  forestPreloaded = true;
  for (const name of FOREST_MODEL_NAMES) {
    useGLTF.preload(modelUrl(name));
  }
}

let sharedPlantMaterial = null;

export function getSharedPlantMaterial() {
  if (!sharedPlantMaterial) {
    sharedPlantMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.78,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
  }
  return sharedPlantMaterial;
}

const flatMaterialCache = new Map();

/**
 * Cached crisp flat-shaded low-poly material for procedural animals, cottages, and villagers.
 */
export function getFlatMaterial(color, opts = {}) {
  const key = `${color}|${opts.roughness ?? 0.8}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}|${opts.side ?? 0}`;
  if (!flatMaterialCache.has(key)) {
    flatMaterialCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: opts.roughness ?? 0.8,
        metalness: opts.metalness ?? 0.04,
        emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        side: opts.side ?? THREE.FrontSide,
      })
    );
  }
  return flatMaterialCache.get(key);
}

/**
 * Creates a cloned vertex-color plant material with a subtle vertex-shader wind sway.
 */
export function createHeroSwayMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.76,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const uniforms = {
    uTime: { value: 0 },
    uSwayStrength: { value: 1 },
  };
  mat.userData.swayUniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSwayStrength = uniforms.uSwayStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sway = sin(uTime * 1.8 + transformed.y * 3.0) * 0.012 * max(0.0, transformed.y) * uSwayStrength;
        transformed.x += sway;`
      );
  };
  mat.customProgramCacheKey = () => 'hero-plant-wind-sway-v1';

  return mat;
}

/**
 * Normalizes and merges all Mesh geometries inside a GLTF scene into a single
 * BufferGeometry with consistent position, normal, and RGB Float32 vertex colors.
 */
export function mergeGeometry(gltfScene) {
  gltfScene.updateMatrixWorld(true);
  const parts = [];

  gltfScene.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;

    const raw = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();

    raw.applyMatrix4(child.matrixWorld);

    if (!raw.attributes.normal) {
      raw.computeVertexNormals();
    }

    const posAttr = raw.attributes.position;
    const count = posAttr.count;
    const rgb = new Float32Array(count * 3);
    const colAttr = raw.attributes.color;

    if (colAttr) {
      for (let i = 0; i < count; i++) {
        rgb[i * 3] = colAttr.getX(i);
        rgb[i * 3 + 1] = colAttr.getY(i);
        rgb[i * 3 + 2] = colAttr.getZ(i);
      }
    } else {
      rgb.fill(1);
    }

    const clean = new THREE.BufferGeometry();
    clean.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(posAttr.array), 3)
    );
    clean.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        new Float32Array(raw.attributes.normal.array),
        3
      )
    );
    clean.setAttribute('color', new THREE.BufferAttribute(rgb, 3));

    raw.dispose();
    parts.push(clean);
  });

  if (parts.length === 0) {
    return new THREE.BufferGeometry();
  }

  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  if (parts.length > 1) {
    for (const p of parts) p.dispose();
  }

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}
