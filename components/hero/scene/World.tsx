import { useMemo } from "react";
import { Mesh } from "three";
import { COLORS, MODELS, SCENE, TEXTURES, type QualityTier } from "../config";
import { useGeometry, useLayout } from "./useLayout";
import { useBaked } from "./useBaked";
import { bakedMaterial, withArchUV } from "./baked";
import { MeshBasicMaterial, Color } from "three";
import { CursorButterflies } from "./CursorButterflies";
import { Sky } from "./Sky";
import { Water } from "./Water";
import { PearlSphere } from "./PearlSphere";
import { Grass } from "./Grass";
import { Particles } from "./Particles";
import { CameraRig } from "./CameraRig";
import type { HeroState } from "../state";

/** Everything in the 3D room. Transforms from objectsData.glb, shading from the baked KTX2 atlases. */
export function World({ state, quality, sphereRef }: { state: HeroState; quality: QualityTier; sphereRef: React.RefObject<Mesh> }) {
  const L = useLayout();
  const room1 = useGeometry(MODELS.room1), room2 = useGeometry(MODELS.room2), archRaw = useGeometry(MODELS.arch);
  const rocks = useGeometry(MODELS.rocks), land = useGeometry(MODELS.land), blade = useGeometry(MODELS.grass);
  const chair = useGeometry(MODELS.chair), table = useGeometry(MODELS.table), pillows = useGeometry(MODELS.pillows);
  const arch = useMemo(() => withArchUV(archRaw), [archRaw]);

  const t = {
    room1: useBaked(TEXTURES.room1), room2: useBaked(TEXTURES.room2), arch: useBaked(TEXTURES.arch),
    rocks: useBaked(TEXTURES.rocks), chair: useBaked(TEXTURES.chair), table: useBaked(TEXTURES.table), pillows: useBaked(TEXTURES.pillows),
  };
  const mats = useMemo(() => ({
    room1: bakedMaterial(t.room1), room2: bakedMaterial(t.room2), arch: bakedMaterial(t.arch),
    rocks: bakedMaterial(t.rocks), chair: bakedMaterial(t.chair), table: bakedMaterial(t.table), pillows: bakedMaterial(t.pillows),
    // land-group.glb has NO normals: a lit material turned it into NaN → black blocks. Unlit, grass covers it anyway.
    land: new MeshBasicMaterial({ color: new Color("#8e6a9f") }),
  }), [t.room1, t.room2, t.arch, t.rocks, t.chair, t.table, t.pillows]);

  const p = L.place;
  const mesh = (g: typeof room1, m: keyof typeof mats, name: string) => {
    const a = p(name);
    return <mesh geometry={g} material={mats[m]} position={a.position} quaternion={a.quaternion} scale={a.scale} />;
  };

  return (
    <>
      <CameraRig camPoints={L.camPoints} tgtPoints={L.tgtPoints} state={state} />
      <Sky />
      {/* only the grass is lit in real time; everything else is baked */}
      <hemisphereLight args={[SCENE.hemiSky, SCENE.hemiGround, SCENE.hemiIntensity]} />
      <directionalLight position={SCENE.sunDir.clone().normalize().multiplyScalar(0.7).toArray()} color={SCENE.sunColor} intensity={SCENE.sunIntensity * 0.45} />

      {mesh(room1, "room1", "room-1")}
      {mesh(room2, "room2", "room-2")}
      {mesh(arch, "arch", "ho")}
      {mesh(arch, "arch", "conta")}
      {mesh(rocks, "rocks", "rock")}
      {mesh(land, "land", "land")}
      {mesh(chair, "chair", "chair")}
      {mesh(table, "table", "table-3")}
      {mesh(pillows, "pillows", "pillow")}

      <Grass land={land} blade={blade} at={p("land")} quality={quality} />
      <PearlSphere meshRef={sphereRef} />
      <Water quality={quality} />
      <Particles />
      <CursorButterflies state={state} quality={quality} />
    </>
  );
}
