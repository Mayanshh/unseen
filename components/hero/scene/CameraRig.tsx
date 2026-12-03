import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from "three";
import { CAMERA, HERO_VIEW } from "../config";
import type { HeroState } from "../state";

const ease = (t: number) => 1 - Math.pow(1 - t, 4); // easeOutQuart

/**
 * Camera follows the exported cam/tgt curves (progress 0 = hero), then layers:
 *  1. intro dolly-in + FOV settle, 2. pointer parallax (damped), 3. idle breathing.
 */
export function CameraRig({ camPoints, tgtPoints, state }: { camPoints: Vector3[]; tgtPoints: Vector3[]; state: HeroState }) {
  // progress 0 = the measured hero pose; the exported scroll path continues from there
  const camCurve = useMemo(() => new CatmullRomCurve3([new Vector3(...HERO_VIEW.pos), ...camPoints.slice(1)], false, "centripetal"), [camPoints]);
  const tgtCurve = useMemo(() => new CatmullRomCurve3([new Vector3(...HERO_VIEW.look), ...tgtPoints.slice(1)], false, "centripetal"), [tgtPoints]);
  const v = useMemo(() => ({ pos: new Vector3(), look: new Vector3(), fwd: new Vector3(), right: new Vector3(), up: new Vector3(0, 1, 0) }), []);

  useFrame(({ camera, clock }, dt) => {
    const cam = camera as PerspectiveCamera;
    const k = 1 - Math.exp(-CAMERA.damping * dt);
    const s = state.smooth;
    const tx = state.reducedMotion ? 0 : (state.pointer.x - 0.5) * 2;
    const ty = state.reducedMotion ? 0 : -(state.pointer.y - 0.5) * 2;
    s.x += (tx - s.x) * k; s.y += (ty - s.y) * k;

    const p = MathUtils.clamp(state.progress, 0, 1);
    camCurve.getPointAt(p, v.pos);
    tgtCurve.getPointAt(p, v.look);

    const e = ease(MathUtils.clamp(state.intro, 0, 1));
    v.fwd.subVectors(v.look, v.pos).normalize();
    v.right.crossVectors(v.fwd, v.up).normalize();

    // intro: start further back + a touch higher, then glide in
    v.pos.addScaledVector(v.fwd, -(1 - e) * CAMERA.introPush);
    v.pos.y += (1 - e) * CAMERA.introLift;

    // pointer parallax
    v.pos.addScaledVector(v.right, s.x * CAMERA.parallaxPos);
    v.pos.y += s.y * CAMERA.parallaxLift;
    v.look.addScaledVector(v.right, s.x * CAMERA.parallaxLook);
    v.look.y += s.y * CAMERA.parallaxLift * 2.2;

    // idle breathing
    const t = clock.elapsedTime;
    v.pos.y += Math.sin(t * 0.55) * CAMERA.breathe;
    v.pos.addScaledVector(v.right, Math.sin(t * 0.37) * CAMERA.breathe);

    cam.position.copy(v.pos);
    cam.lookAt(v.look);
    const fov = HERO_VIEW.fov + (1 - e) * CAMERA.introFov;
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
  });
  return null;
}
