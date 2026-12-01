import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { getSharedPlantMaterial, mergeGeometry, modelUrl } from './assets.js';
import { growth } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

function InstancedPlantLayer({ assetName, instances }) {
  const meshRef = useRef(null);
  const gltf = useGLTF(modelUrl(assetName));
  const geometry = useMemo(() => mergeGeometry(gltf.scene), [gltf.scene]);
  const material = useMemo(() => getSharedPlantMaterial(), []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastG = useMemo(() => new Float32Array(instances.length).fill(-1), [instances.length]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  // Initialize hidden matrices once
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < instances.length; i++) {
      mesh.setMatrixAt(i, dummy.matrix);
      lastG[i] = 0;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instances, dummy, lastG]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || instances.length === 0) return;

    const p = scrollStore.current;
    let dirty = false;

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      const g = growth(p, inst.growStart, inst.growEnd, false);
      if (Math.abs(g - lastG[i]) < 1e-4) continue;

      lastG[i] = g;
      const s = inst.scale * g;
      dummy.position.set(inst.x, 0, inst.z);
      dummy.rotation.set(0, inst.rotY, 0);
      dummy.scale.setScalar(s);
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

export function Patch({ layout, lowPerf = false }) {
  const grouped = useMemo(() => {
    const map = { plant: [], kangkong: [], grass_tuft: [] };
    if (!layout?.instances) return map;

    for (const item of layout.instances) {
      if (map[item.asset]) {
        map[item.asset].push(item);
      }
    }

    // Performance budget: on mobile / low-perf mode trim grass tufts to 60 closest
    if (lowPerf && map.grass_tuft.length > 60) {
      map.grass_tuft = [...map.grass_tuft]
        .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))
        .slice(0, 60);
    }

    return map;
  }, [layout, lowPerf]);

  return (
    <group>
      <InstancedPlantLayer assetName="plant" instances={grouped.plant} />
      <InstancedPlantLayer assetName="kangkong" instances={grouped.kangkong} />
      <InstancedPlantLayer
        assetName="grass_tuft"
        instances={grouped.grass_tuft}
      />
    </group>
  );
}
