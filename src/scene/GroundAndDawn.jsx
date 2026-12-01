import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { textureUrl } from './assets.js';
import { smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

export function GroundAndDawn() {
  const dawnGlowRef = useRef(null);
  const dawnMatRef = useRef(null);

  const [grassAlbedo, glowTex] = useTexture([
    textureUrl('ground_grass_albedo.jpg'),
    textureUrl('glow_particle.png'),
  ]);

  useEffect(() => {
    grassAlbedo.colorSpace = THREE.SRGBColorSpace;
    grassAlbedo.wrapS = THREE.RepeatWrapping;
    grassAlbedo.wrapT = THREE.RepeatWrapping;
    grassAlbedo.repeat.set(30, 30);
    grassAlbedo.anisotropy = 4;
    grassAlbedo.needsUpdate = true;
  }, [grassAlbedo]);

  useFrame(() => {
    const sprite = dawnGlowRef.current;
    const mat = dawnMatRef.current;
    if (!sprite || !mat) return;

    const p = scrollStore.current;
    const rise = smootherstep(0.33, 0.46, p);
    const soften = 1 - 0.55 * smootherstep(0.58, 0.82, p);
    const opacity = 0.72 * rise * soften;

    sprite.visible = opacity > 0.01;
    mat.opacity = opacity;
    const size = 14 + 6 * rise;
    sprite.scale.set(size, size * 0.72, 1);
  });

  return (
    <>
      {/* Single-sided (+Y facing) ground disc at y=0: invisible from underground cutaway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[44, 64]} />
        <meshStandardMaterial
          map={grassAlbedo}
          roughness={0.94}
          metalness={0}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Dawn-colored sun glow sprite near the horizon */}
      <sprite ref={dawnGlowRef} position={[9, 5.2, -28]} visible={false}>
        <spriteMaterial
          ref={dawnMatRef}
          map={glowTex}
          color="#f2c46b"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </>
  );
}
