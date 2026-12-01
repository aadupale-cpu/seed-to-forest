import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { scrollStore } from '../scroll/useScrollProgress.js';
import { mapProgressToCurveU } from './growth.js';

export function CameraRig({ keyframes, stages }) {
  const { camera } = useThree();
  const posTmp = useRef(new THREE.Vector3());
  const lookTmp = useRef(new THREE.Vector3());

  const { posCurve, lookCurve, stagePoses } = useMemo(() => {
    const posPoints = keyframes.map((k) => new THREE.Vector3(...k.pos));
    const lookPoints = keyframes.map((k) => new THREE.Vector3(...k.look));

    const pCurve = new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.45);
    const lCurve = new THREE.CatmullRomCurve3(lookPoints, false, 'catmullrom', 0.45);

    const poses = (stages || []).map((st) => {
      const mid = (st.from + st.to) * 0.5;
      const u = mapProgressToCurveU(keyframes, mid);
      return {
        from: st.from,
        to: st.to,
        pos: pCurve.getPoint(u),
        look: lCurve.getPoint(u),
      };
    });

    return { posCurve: pCurve, lookCurve: lCurve, stagePoses: poses };
  }, [keyframes, stages]);

  useFrame(() => {
    const p = scrollStore.current;

    if (scrollStore.reducedMotion && stagePoses.length > 0) {
      let chosen = stagePoses[stagePoses.length - 1];
      for (let i = 0; i < stagePoses.length; i++) {
        if (p <= stagePoses[i].to || i === stagePoses.length - 1) {
          chosen = stagePoses[i];
          break;
        }
      }
      camera.position.copy(chosen.pos);
      camera.lookAt(chosen.look);
      return;
    }

    const u = mapProgressToCurveU(keyframes, p);
    posCurve.getPoint(u, posTmp.current);
    lookCurve.getPoint(u, lookTmp.current);

    camera.position.copy(posTmp.current);
    camera.lookAt(lookTmp.current);
  });

  return null;
}
