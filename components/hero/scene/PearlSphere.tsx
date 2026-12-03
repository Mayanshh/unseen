import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, MeshMatcapMaterial } from "three";
import { SCENE, TEXTURES } from "../config";
import { useBaked } from "./useBaked";
import type { Placement } from "./useLayout";

/** Pearl = matcap (the supplied iridescent matcap), gently bobbing. One cheap draw, no lights needed. */
export function PearlSphere({ meshRef }: { at?: Placement; meshRef: React.RefObject<Mesh> }) {
  const local = useRef<Mesh>(null);
  const matcap = useBaked(TEXTURES.pearl, { mips: false });
  const mat = useMemo(() => new MeshMatcapMaterial({ matcap, fog: false, toneMapped: false }), [matcap]);
  useFrame(({ clock }) => {
    const m = meshRef.current ?? local.current;
    if (m) m.position.y = SCENE.spherePos[1] + Math.sin(clock.elapsedTime * 0.7) * SCENE.sphereFloat;
  });
  return (
    <mesh ref={meshRef} position={[...SCENE.spherePos]} material={mat}>
      <sphereGeometry args={[SCENE.sphereRadius, 64, 48]} />
    </mesh>
  );
}
