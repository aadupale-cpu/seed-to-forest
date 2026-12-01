import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import {
  getSharedPlantMaterial,
  mergeGeometry,
  modelUrl,
  textureUrl,
} from './assets.js';
import { mulberry32, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

const SOIL_ROCK_COUNT = 26;

export function SoilBlock() {
  const groupRef = useRef(null);
  const rocksRef = useRef(null);

  const [crossSection, soilAlbedo, soilNormal, soilRoughness] = useTexture([
    textureUrl('soil_cross_section.jpg'),
    textureUrl('soil_albedo.jpg'),
    textureUrl('soil_normal.png'),
    textureUrl('soil_roughness.jpg'),
  ]);

  const rockGltf = useGLTF(modelUrl('rock'));
  const rockGeo = useMemo(() => mergeGeometry(rockGltf.scene), [rockGltf.scene]);
  const sharedMat = useMemo(() => getSharedPlantMaterial(), []);

  useEffect(() => {
    return () => rockGeo.dispose();
  }, [rockGeo]);

  const materials = useMemo(() => {
    crossSection.colorSpace = THREE.SRGBColorSpace;
    crossSection.flipY = true;
    crossSection.anisotropy = 4;
    crossSection.needsUpdate = true;

    for (const tex of [soilAlbedo, soilNormal, soilRoughness]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 2);
      tex.needsUpdate = true;
    }
    soilAlbedo.colorSpace = THREE.SRGBColorSpace;

    const sideMat = new THREE.MeshStandardMaterial({
      map: soilAlbedo,
      normalMap: soilNormal,
      roughnessMap: soilRoughness,
      roughness: 0.95,
      metalness: 0,
    });

    const frontMat = new THREE.MeshStandardMaterial({
      map: crossSection,
      normalMap: soilNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.92,
      metalness: 0,
    });

    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    return [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
  }, [crossSection, soilAlbedo, soilNormal, soilRoughness]);

  useEffect(() => {
    return () => {
      materials[0].dispose();
      materials[4].dispose();
    };
  }, [materials]);

  // Deterministic half-buried pebbles/rocks along the cutaway face, leaving a clean pocket around (0, -1.2)
  useEffect(() => {
    const mesh = rocksRef.current;
    if (!mesh) return;

    const rand = mulberry32(101);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let attempts = 0;

    while (placed < SOIL_ROCK_COUNT && attempts < 200) {
      attempts++;
      const x = (rand() - 0.5) * 6.8;
      const y = -0.35 - rand() * 3.1;
      const distToSeed = Math.hypot(x, y + 1.2);
      if (distToSeed < 0.42) continue;

      const scale = 0.3 + rand() * 0.5;
      dummy.position.set(x, y, -0.045);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }

    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
  }, [rockGeo]);

  useFrame(() => {
    if (!groupRef.current) return;
    const p = scrollStore.current;
    // Once camera is above ground and ground grass disc covers y=0, hide soil cutaway cleanly
    const visible = p < 0.54;
    groupRef.current.visible = visible;
    if (visible && p > 0.45) {
      const fade = 1 - smootherstep(0.45, 0.54, p);
      materials[4].transparent = true;
      materials[4].opacity = fade;
      materials[0].transparent = true;
      materials[0].opacity = fade;
    } else if (visible) {
      if (materials[4].transparent) {
        materials[4].transparent = false;
        materials[4].opacity = 1;
        materials[0].transparent = false;
        materials[0].opacity = 1;
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* 8m wide x 4m tall x 4m deep; top at y=0, front face at z=-0.04 */}
      <mesh position={[0, -2, -2.04]} material={materials}>
        <boxGeometry args={[8, 4, 4]} />
      </mesh>

      <instancedMesh
        ref={rocksRef}
        args={[rockGeo, sharedMat, SOIL_ROCK_COUNT]}
        frustumCulled={false}
      />
    </group>
  );
}
