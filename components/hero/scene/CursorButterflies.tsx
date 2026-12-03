import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, Vector2, Vector3 } from "three";
import { MODELS, QUALITY, SWARM, type QualityTier } from "../config";
import { useGeometry } from "./useLayout";
import type { HeroState } from "../state";

/**
 * Cursor-born butterflies.
 *
 * Strategy
 *  • NOTHING is drawn or simulated until the pointer actually moves: the mesh is hidden while the pool is empty.
 *  • A fast stroke spawns a butterfly at the cursor (on the cursor ray, at a random depth). Spawn rate follows the
 *    pointer speed (budget accumulator + cooldown) so slow movement is calm and a swipe releases a small flurry.
 *  • The pool is a ring buffer (oldest butterfly is recycled), sized by quality tier.
 *  • The CPU only writes three tiny instance attributes when something spawns. Flight (flutter near the birth point,
 *    then a decelerating glide along the stroke direction), wing flap, fade in/out and culling are ALL in the shader.
 *  • Looks dreamy: wings are procedural with soft edges, a halo glow, and depth-of-field softness
 *    (blurrier the further they are from the focus distance).
 *
 * butterfly.glb is a flat 14×8 plane (x = span, z = body, head at −z) with the flap weight in COLOR_0
 * (1 at the body → 0 at the tips); it has no texture or animation, hence the procedural wings.
 */
const MAX_POOL = QUALITY.high.swarm;

const vertex = /* glsl */ `
  uniform float uTime; uniform vec2 uSize; uniform float uFocus, uFocusR;
  attribute float aW; attribute vec4 aOrigin, aDirS, aRnd;       // origin.xyz+birth, dir.xyz+speed, size/phase/tone/life
  varying vec2 vP; varying float vA, vLit, vTone, vBlur;
  vec3 pathPos(float age){
    float travel = aDirS.w * (1. - exp(-age*.55)) * 3.;            // eases out: a lazy glide
    float ph = aRnd.y*6.283;
    float amp = .0045 + .004*smoothstep(0., 2.5, age);
    vec3 m = vec3(sin(age*1.7 + ph)*.9, sin(age*2.3 + ph*1.3)*.55, cos(age*1.3 + ph*.7)*.9) * amp;
    return aOrigin.xyz + aDirS.xyz*travel + m + vec3(0., age*.0012, 0.);
  }
  void main(){
    float age = uTime - aOrigin.w, life = aRnd.w;
    vP = position.xz; vTone = aRnd.z;
    if(age < 0. || age > life){ vA = 0.; vLit = 1.; vBlur = 0.; gl_Position = vec4(2., 2., 2., 1.); return; }   // culled: costs nothing
    vec3 p0 = pathPos(age), p1 = pathPos(age + .05);
    vec3 f = normalize(p1 - p0 + vec3(0., 1e-6, 0.));
    vec3 zA = -f, xA = normalize(cross(vec3(0.,1.,0.), zA)), yA = cross(zA, xA);
    float glide = smoothstep(.6, 3., age);
    float freq = mix(10., 16., fract(aRnd.y*7.31)) * (1. + (1. - glide)*.3);
    float fl = sin(age*freq + aRnd.y*40.);
    float tip = 1. - aW;
    float ang = .42 + fl*.8 + tip*fl*.18;
    float ax = abs(position.x);
    vec3 loc = vec3(sign(position.x)*ax*cos(ang), ax*sin(ang) + tip*tip*fl*.06, position.z);
    float size = mix(uSize.x, uSize.y, aRnd.x) * 1.35;               // plane is 35% larger than the wings so the halo has room
    vec3 world = p0 + (xA*loc.x + yA*loc.y + zA*loc.z) * size;
    vec3 n = normalize(xA*(-sign(position.x)*sin(ang)) + yA*cos(ang));
    vLit = .7 + .3*abs(dot(n, normalize(vec3(.35,.8,.45))));
    vec4 mv = viewMatrix * vec4(world, 1.);
    vBlur = clamp(abs(-mv.z - uFocus)/uFocusR, 0., 1.);
    vA = smoothstep(0., .5, age) * (1. - smoothstep(life - 1.8, life, age));
    gl_Position = projectionMatrix * mv;
  }`;

const fragment = /* glsl */ `
  uniform float uGlow;
  varying vec2 vP; varying float vA, vLit, vTone, vBlur;
  void main(){
    if(vA < .01) discard;
    float u = abs(vP.x)*1.35, v = vP.y*1.35;
    float e1 = length(vec2(u - .46, v + .22 + .30*(u - .45)) / vec2(.54, .40));   // forewing
    float e2 = length(vec2(u - .30, v - .40 + .12*u) / vec2(.32, .40));           // hindwing
    float e = min(e1, e2);
    float soft = mix(.10, .45, vBlur);                                              // a little blur always, more when out of focus
    float wing = 1. - smoothstep(1. - soft, 1. + soft*.5, e);
    float body = (1. - smoothstep(.55, 1.15, length(vec2(u/.04, (v - .05)/.65)))) * .55;
    float halo = exp(-pow(max(e - .55, 0.), 2.)*2.6) * uGlow;
    halo *= 1. - smoothstep(.78, 1., max(abs(vP.x), abs(vP.y)));                    // never touches the quad edge
    float rim = smoothstep(.35, 1., e);
    vec3 pearl = mix(vec3(1., .985, 1.), vec3(.74, .70, .84), rim*.5 + vTone*.15);
    pearl += .06*cos(6.283*(vec3(0., .33, .67) + e*.7 + vTone));                   // faint iridescence
    vec3 wingCol = pearl * mix(.9, 1.05, vLit);
    vec3 glowCol = vec3(1., .94, 1.);
    vec3 col = mix(glowCol, wingCol, clamp(wing*1.2, 0., 1.));
    col = mix(col, vec3(.40, .36, .46), body);
    float a = clamp(wing*.78 + halo*.5 + body, 0., 1.) * vA * (1. - .3*vBlur);
    if(a < .01) discard;
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

export function CursorButterflies({ state, quality }: { state: HeroState; quality: QualityTier }) {
  const src = useGeometry(MODELS.butterfly);
  const pool = QUALITY[quality].swarm;

  const { geo, origin, dir, rnd } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", src.getAttribute("position"));
    g.setIndex(src.getIndex());
    const col = src.getAttribute("color");
    const w = new Float32Array(src.getAttribute("position").count);
    for (let i = 0; i < w.length; i++) w[i] = col ? col.getX(i) : 0;
    g.setAttribute("aW", new Float32BufferAttribute(w, 1));
    const mk = () => { const a = new InstancedBufferAttribute(new Float32Array(MAX_POOL * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
    const o = mk(), d = mk(), r = mk();
    for (let i = 0; i < MAX_POOL; i++) o.setXYZW(i, 0, 0, 0, -1e4);     // "never born" → culled in the shader
    g.setAttribute("aOrigin", o); g.setAttribute("aDirS", d); g.setAttribute("aRnd", r);
    return { geo: g, origin: o, dir: d, rnd: r };
  }, [src]);

  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uGlow: { value: SWARM.glow }, uFocus: { value: SWARM.focus }, uFocusR: { value: SWARM.focusRange },
      uSize: { value: new Vector2(SWARM.size[0], SWARM.size[1]) },
    },
  }), []);

  const ref = useRef<InstancedMesh>(null);
  const sim = useRef({ head: 0, last: -9, px: 0.5, py: 0.5, sp: 0, mx: 0, my: 0, budget: 0, until: 0 });
  const tmp = useMemo(() => ({ ray: new Vector3(), r: new Vector3(), u: new Vector3(), f: new Vector3(), d: new Vector3() }), []);
  useEffect(() => { if (ref.current) { ref.current.count = pool; ref.current.visible = false; } }, [pool]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame(({ clock, camera }, dt) => {
    const m = ref.current; if (!m) return;
    const s = sim.current, t = clock.elapsedTime;
    mat.uniforms.uTime.value = t;

    // pointer speed in viewport-widths per second, smoothed
    const dx = state.pointer.x - s.px, dy = (state.pointer.y - s.py) * 0.5625;
    s.px = state.pointer.x; s.py = state.pointer.y;
    const inst = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
    s.sp += (inst - s.sp) * (1 - Math.exp(-dt * 10));
    if (inst > 1e-4) { const k = 1 / Math.hypot(dx, dy); s.mx += (dx * k - s.mx) * 0.4; s.my += (dy * k - s.my) * 0.4; }

    const allowed = !state.reducedMotion && state.reveal > 0.9 && state.progress < 0.4;
    if (allowed && s.sp > SWARM.minSpeed) {
      s.budget = Math.min(2, s.budget + SWARM.perSecond * Math.min(1, s.sp / 1.6) * dt);
      if (s.budget >= 1 && t - s.last >= SWARM.cooldown) {
        s.budget -= 1; s.last = t;
        const i = s.head; s.head = (s.head + 1) % pool;
        const rr = Math.random;
        // spawn on the cursor ray at a random depth
        tmp.ray.set(state.pointer.x * 2 - 1, -(state.pointer.y * 2 - 1), 0.5).unproject(camera).sub(camera.position).normalize();
        const D = SWARM.depth[0] + rr() * (SWARM.depth[1] - SWARM.depth[0]);
        tmp.r.set(1, 0, 0).applyQuaternion(camera.quaternion);
        tmp.u.set(0, 1, 0).applyQuaternion(camera.quaternion);
        tmp.f.set(0, 0, -1).applyQuaternion(camera.quaternion);
        const jx = (rr() - 0.5) * 0.012, jy = (rr() - 0.5) * 0.012;
        const ox = camera.position.x + tmp.ray.x * D + tmp.r.x * jx + tmp.u.x * jy;
        const oy = camera.position.y + tmp.ray.y * D + tmp.r.y * jx + tmp.u.y * jy;
        const oz = camera.position.z + tmp.ray.z * D + tmp.r.z * jx + tmp.u.z * jy;
        // glide along the stroke (with spread), a little upward, a little away from the camera
        const a = rr() * 6.283, mx = s.mx * 0.9 + Math.cos(a) * 0.7, my = -s.my * 0.9 + Math.sin(a) * 0.4 + 0.35, mz = (rr() - 0.35) * 0.6;
        tmp.d.set(0, 0, 0).addScaledVector(tmp.r, mx).addScaledVector(tmp.u, my).addScaledVector(tmp.f, mz).normalize();
        const life = SWARM.life[0] + rr() * (SWARM.life[1] - SWARM.life[0]);
        origin.setXYZW(i, ox, oy, oz, t);
        dir.setXYZW(i, tmp.d.x, tmp.d.y, tmp.d.z, 0.014 + rr() * 0.016);
        rnd.setXYZW(i, rr(), rr(), rr(), life);
        origin.needsUpdate = dir.needsUpdate = rnd.needsUpdate = true;
        s.until = Math.max(s.until, t + life + 0.1);
      }
    }
    m.visible = t < s.until;     // nothing alive → no draw call at all (also skipped in the water reflection)
  });

  return <instancedMesh ref={ref} args={[geo, mat, MAX_POOL]} frustumCulled={false} renderOrder={6} />;
}
