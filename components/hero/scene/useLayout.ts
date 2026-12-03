import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { BufferGeometry, Mesh, Object3D, Quaternion, Vector3 } from "three";
import { DRACO_PATH, MODELS } from "../config";

export interface Placement { position: Vector3; quaternion: Quaternion; scale: Vector3 }

/**
 * objectsData.glb is a pure transform sheet exported from Blender:
 *  - named empties for every prop (chair, rock, room-1, sphere, water, land, ho/conta = arch instances…)
 *  - `cam` (4 pts) and `tgt` (2 pts) groups that describe the scroll camera path.
 * The hero is the *end* of both paths, so we reverse them (progress 0 = hero).
 */
export function useLayout() {
  const { scene } = useGLTF(MODELS.layout, DRACO_PATH);
  return useMemo(() => {
    const place = (name: string): Placement => {
      const o = scene.getObjectByName(name);
      return {
        position: o ? o.position.clone() : new Vector3(),
        quaternion: o ? o.quaternion.clone() : new Quaternion(),
        scale: o ? o.scale.clone() : new Vector3(1, 1, 1),
      };
    };
    const pts = (group: string) => {
      const g = scene.getObjectByName(group);
      return (g?.children ?? []).map((c) => c.position.clone()).reverse();
    };
    return {
      place,
      camPoints: pts("cam"),
      tgtPoints: pts("tgt"),
    };
  }, [scene]);
}

/** first mesh geometry of a GLB (all our assets are single-mesh exports) */
export function useGeometry(url: string): BufferGeometry {
  const { scene } = useGLTF(url, DRACO_PATH);
  return useMemo(() => {
    let g: BufferGeometry | null = null;
    scene.traverse((o: Object3D) => { if (!g && (o as Mesh).isMesh) g = (o as Mesh).geometry; });
    if (!g) throw new Error(`No mesh in ${url}`);
    return g;
  }, [scene, url]);
}

export const preloadModels = () => Object.values(MODELS).forEach((u) => useGLTF.preload(u, DRACO_PATH));
