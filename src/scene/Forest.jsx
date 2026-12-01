import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import { loadForestData } from '../data/loadManifest.js';
import {
  getSharedPlantMaterial,
  mergeGeometry,
  modelUrl,
  preloadForestModels,
  textureUrl,
} from './assets.js';
import { growth, mulberry32, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';
import { ForestWildlife } from './Animals.jsx';
import {
  ForestVillage,
  VILLAGE_CENTER,
  VILLAGE_CLEAR_RADIUS,
} from './Village.jsx';

const AIR_MOTE_COUNT = 200;

function InstancedForestLayer({ assetName, instances, staticFull = false }) {
  const meshRef = useRef(null);
  const gltf = useGLTF(modelUrl(assetName));
  const geometry = useMemo(() => mergeGeometry(gltf.scene), [gltf.scene]);
  const material = useMemo(() => getSharedPlantMaterial(), []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastG = useMemo(
    () => new Float32Array(instances.length).fill(-1),
    [instances.length]
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      const g = staticFull ? 1 : 0;
      dummy.position.set(inst.x, 0, inst.z);
      dummy.rotation.set(0, inst.rotY, 0);
      dummy.scale.setScalar(inst.scale * g);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      lastG[i] = g;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instances, staticFull, dummy, lastG]);

  useFrame(() => {
    if (staticFull) return;
    const mesh = meshRef.current;
    if (!mesh || instances.length === 0) return;

    const p = scrollStore.current;
    let dirty = false;

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      const g = growth(p, inst.growStart, inst.growEnd, false);
      if (Math.abs(g - lastG[i]) < 1e-4) continue;

      lastG[i] = g;
      dummy.position.set(inst.x, 0, inst.z);
      dummy.rotation.set(0, inst.rotY, 0);
      dummy.scale.setScalar(inst.scale * g);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      dirty = true;
    }

    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  if (instances.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, instances.length]}
      frustumCulled={false}
    />
  );
}

function ForestMotes() {
  const pointsRef = useRef(null);
  const matRef = useRef(null);
  const glowTex = useTexture(textureUrl('glow_particle.png'));

  const { geometry, basePositions, speeds } = useMemo(() => {
    const rand = mulberry32(2026);
    const pos = new Float32Array(AIR_MOTE_COUNT * 3);
    const base = new Float32Array(AIR_MOTE_COUNT * 3);
    const spd = new Float32Array(AIR_MOTE_COUNT * 2);

    for (let i = 0; i < AIR_MOTE_COUNT; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 2 + Math.sqrt(rand()) * 24;
      const x = Math.cos(angle) * radius;
      const y = 0.6 + rand() * 9.5;
      const z = Math.sin(angle) * radius;

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;

      spd[i * 2] = 0.18 + rand() * 0.35;
      spd[i * 2 + 1] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geometry: geo, basePositions: base, speeds: spd };
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(({ clock }) => {
    const points = pointsRef.current;
    const mat = matRef.current;
    if (!points || !mat) return;

    const p = scrollStore.current;
    if (scrollStore.reducedMotion || p < 0.72) {
      points.visible = false;
      return;
    }

    points.visible = true;
    const fadeIn = smootherstep(0.74, 0.9, p);
    mat.opacity = 0.42 * fadeIn;

    const t = clock.getElapsedTime();
    const posAttr = geometry.attributes.position;
    const arr = posAttr.array;

    for (let i = 0; i < AIR_MOTE_COUNT; i++) {
      const riseRate = speeds[i * 2];
      const phase = speeds[i * 2 + 1];
      const yOffset = (t * riseRate + phase) % 9.5;
      arr[i * 3] = basePositions[i * 3] + Math.sin(t * 0.4 + phase) * 0.35;
      arr[i * 3 + 1] = 0.6 + ((basePositions[i * 3 + 1] - 0.6 + yOffset) % 9.5);
      arr[i * 3 + 2] = basePositions[i * 3 + 2] + Math.cos(t * 0.35 + phase) * 0.35;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry} visible={false} frustumCulled={false}>
      <pointsMaterial
        ref={matRef}
        map={glowTex}
        color="#ffe8b0"
        size={0.22}
        sizeAttenuation
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function GodRays() {
  const mat1Ref = useRef(null);
  const mat2Ref = useRef(null);
  const groupRef = useRef(null);

  const rayTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, 'rgba(255, 244, 210, 0.0)');
      grad.addColorStop(0.22, 'rgba(255, 240, 198, 0.32)');
      grad.addColorStop(0.68, 'rgba(255, 236, 185, 0.14)');
      grad.addColorStop(1, 'rgba(255, 236, 185, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 512);

      // Soft horizontal feathering so edges disappear
      ctx.globalCompositeOperation = 'destination-in';
      const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
      hGrad.addColorStop(0, 'rgba(0,0,0,0)');
      hGrad.addColorStop(0.35, 'rgba(0,0,0,1)');
      hGrad.addColorStop(0.65, 'rgba(0,0,0,1)');
      hGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, 256, 512);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => rayTexture.dispose();
  }, [rayTexture]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const p = scrollStore.current;
    const fade = smootherstep(0.76, 0.94, p);
    group.visible = fade > 0.01 && !scrollStore.reducedMotion;
    if (mat1Ref.current) mat1Ref.current.opacity = 0.16 * fade;
    if (mat2Ref.current) mat2Ref.current.opacity = 0.12 * fade;
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh position={[4, 9, -4]} rotation={[0.18, -0.45, -0.34]}>
        <planeGeometry args={[9, 24]} />
        <meshBasicMaterial
          ref={mat1Ref}
          map={rayTexture}
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh position={[-5, 9.5, 3]} rotation={[0.14, 0.35, -0.28]}>
        <planeGeometry args={[11, 26]} />
        <meshBasicMaterial
          ref={mat2Ref}
          map={rayTexture}
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

export default function Forest({ lowPerf = false }) {
  const [layout, setLayout] = useState(null);

  useEffect(() => {
    preloadForestModels();
    let mounted = true;
    loadForestData().then((data) => {
      if (mounted) setLayout(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const grouped = useMemo(() => {
    const map = {
      tree_broadleaf: [],
      tree_pine: [],
      tree_young: [],
      bush: [],
      rock: [],
    };
    if (!layout?.instances) return map;

    for (const item of layout.instances) {
      if (!map[item.asset]) continue;
      // Keep the village glade and deer meadow clearing open so trees never intersect cottages
      const distVillage = Math.hypot(
        item.x - VILLAGE_CENTER[0],
        item.z - VILLAGE_CENTER[2]
      );
      if (distVillage < VILLAGE_CLEAR_RADIUS) continue;
      const distDeerGlade = Math.hypot(item.x + 4.6, item.z - 5.2);
      if (item.asset.startsWith('tree_') && distDeerGlade < 3.4) continue;
      map[item.asset].push(item);
    }

    // Performance budget: trim outer instances on mobile / degraded frames (JSON untouched)
    if (lowPerf) {
      const sortNear = (arr) =>
        [...arr].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
      map.tree_broadleaf = sortNear(map.tree_broadleaf).slice(0, 48);
      map.tree_pine = sortNear(map.tree_pine).slice(0, 30);
      map.tree_young = sortNear(map.tree_young).slice(0, 16);
      map.bush = sortNear(map.bush).slice(0, 40);
    }

    return map;
  }, [layout, lowPerf]);

  if (!layout) return null;

  return (
    <group>
      <InstancedForestLayer
        assetName="tree_broadleaf"
        instances={grouped.tree_broadleaf}
      />
      <InstancedForestLayer assetName="tree_pine" instances={grouped.tree_pine} />
      <InstancedForestLayer
        assetName="tree_young"
        instances={grouped.tree_young}
      />
      <InstancedForestLayer assetName="bush" instances={grouped.bush} />
      <InstancedForestLayer
        assetName="rock"
        instances={grouped.rock}
        staticFull
      />
      <ForestVillage />
      <ForestWildlife lowPerf={lowPerf} />
      <ForestMotes />
      <GodRays />
    </group>
  );
}
