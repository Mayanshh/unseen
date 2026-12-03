import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferGeometry, Color, InstancedMesh, Object3D, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from "three";
import { COLORS, QUALITY, type QualityTier } from "../config";
import type { Placement } from "./useLayout";

const MAX = QUALITY.high.grass;

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * The lilac hills: `grass-simple` tufts scattered over `land-group` triangles (area-weighted),
 * as ONE InstancedMesh. Wind sway is done in the vertex shader; quality tiers just change `count`.
 */
export function Grass({ land, blade, at, quality }: { land: BufferGeometry; blade: BufferGeometry; at: Placement; quality: QualityTier }) {
  const ref = useRef<InstancedMesh>(null);
  const uTime = useRef({ value: 0 });
  const mainCam = useThree((s) => s.camera);
  const full = useRef(0);

  // Unlit, fog-aware blade shader. Colour comes from a per-instance hash (no instanceColor needed),
  // so there is nothing to go black if attributes upload late; wind is a cheap two-sine sway.
  const material = useMemo(() => new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      uTime: uTime.current,
      uBase: { value: new Color(COLORS.grassBase) },
      uTip: { value: new Color(COLORS.grassTip) },
    }]),
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec3 uBase, uTip; varying vec3 vCol; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        float h = clamp(position.y/0.0103, 0., 1.); vH = h;
        vec3 ip = instanceMatrix[3].xyz;
        vec3 p = position;
        float w = sin(uTime*1.5 + ip.x*85. + ip.z*60.)*.55 + sin(uTime*2.6 + ip.z*150. + ip.x*40.)*.3;
        p.x += w*h*h*.0016; p.z += w*h*h*.0009;
        float r = fract(sin(dot(ip.xz, vec2(12.9898,78.233)))*43758.5453);
        vCol = mix(uBase, uTip, pow(r, 1.4));
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTip; varying vec3 vCol; varying float vH;
      #include <fog_pars_fragment>
      void main(){
        vec3 c = mix(vCol*.82, mix(vCol, uTip, .55), vH);
        c *= mix(.78, 1.12, vH);
        gl_FragColor = vec4(c, 1.);
        #include <fog_fragment>
      }`,
  }), []);

  const instances = useMemo(() => {
    const pos = land.getAttribute("position");
    const idx = land.getIndex();
    const tri = idx ? idx.count / 3 : pos.count / 3;
    const M = new Object3D();
    M.position.copy(at.position); M.quaternion.copy(at.quaternion); M.scale.copy(at.scale); M.updateMatrix();
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
    const tris: { a: Vector3; b: Vector3; c: Vector3 }[] = [];
    const cum: number[] = [];
    let total = 0;
    for (let i = 0; i < tri; i++) {
      const i0 = idx ? idx.getX(i * 3) : i * 3, i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1, i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(M.matrix);
      b.fromBufferAttribute(pos, i1).applyMatrix4(M.matrix);
      c.fromBufferAttribute(pos, i2).applyMatrix4(M.matrix);
      n.subVectors(b, a).cross(c.clone().sub(a));
      const area = n.length() * 0.5;
      if (area < 1e-12 || Math.abs(n.normalize().y) < 0.35) continue; // top faces only
      total += area; cum.push(total);
      tris.push({ a: a.clone(), b: b.clone(), c: c.clone() });
    }
    const r = rng(1337);
    const out = new Object3D();
    const mats: Float32Array = new Float32Array(MAX * 16);
    for (let i = 0; i < MAX; i++) {
      const pick = r() * total;
      let lo = 0, hi = cum.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < pick) lo = mid + 1; else hi = mid; }
      const t = tris[lo];
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      out.position.set(
        t.a.x + (t.b.x - t.a.x) * u + (t.c.x - t.a.x) * v,
        t.a.y + (t.b.y - t.a.y) * u + (t.c.y - t.a.y) * v,
        t.a.z + (t.b.z - t.a.z) * u + (t.c.z - t.a.z) * v
      );
      out.rotation.set((r() - 0.5) * 0.35, r() * Math.PI * 2, (r() - 0.5) * 0.35);
      out.scale.setScalar(0.7 + r() * 0.9);
      out.updateMatrix();
      out.matrix.toArray(mats, i * 16);
    }
    return { mats };
  }, [land, at]);

  useEffect(() => {
    const m = ref.current; if (!m) return;
    m.instanceMatrix.array.set(instances.mats); m.instanceMatrix.needsUpdate = true;
  }, [instances]);

  useEffect(() => {
    const m = ref.current; if (!m) return;
    full.current = QUALITY[quality].grass; m.count = full.current;
    // the planar reflection re-draws the scene with a *different* camera: it only needs ~35% of the blades (it is blurred anyway)
    m.onBeforeRender = (_r, _s, cam) => { m.count = cam === mainCam ? full.current : Math.round(full.current * 0.35); };
  }, [quality, mainCam]);
  useFrame((_, dt) => { uTime.current.value += dt; material.uniforms.uTime.value = uTime.current.value; });

  return <instancedMesh ref={ref} args={[blade, material, MAX]} frustumCulled={false} />;
}
