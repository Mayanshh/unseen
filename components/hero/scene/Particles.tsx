import { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, ShaderMaterial } from "three";

/**
 * Dust motes: real particles, not flickering sprites.
 * Each mote keeps ONE shape and size, drifts on a slow smooth Lissajous-like path (never changing direction abruptly),
 * rises a hair, wraps inside the room volume and only fades at the volume edges / by depth.
 * No twinkle, no frame cycling, no spin. One draw call; all motion in the vertex shader.
 */
export function Particles({ count = 70 }: { count?: number }) {
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);

  const { geo, mat } = useMemo(() => {
    const g = new BufferGeometry();
    const p = new Float32Array(count * 3), d = new Float32Array(count * 4);
    let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      p.set([-0.14 + r() * 0.2, 0.008 + r() * 0.07, -0.22 + r() * 0.27], i * 3);
      d.set([r() * 6.283, 0.6 + r() * 0.8, 0.0006 + r() * 0.0011, r()], i * 4); // phase, drift speed, world size, seed
    }
    g.setAttribute("position", new BufferAttribute(p, 3));
    g.setAttribute("aData", new BufferAttribute(d, 4));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uH: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 aData; uniform float uTime, uH; varying float vA;
        void main(){
          float t = uTime*.12*aData.y + aData.x;
          vec3 p = position;
          p.x += sin(t*1.0)*.013 + sin(t*.43 + aData.w*9.)*.007;
          p.z += cos(t*.83)*.013 + cos(t*.37 + aData.w*7.)*.006;
          float rise = fract(uTime*.0035*aData.y + aData.w);             // slow upward drift, wraps
          p.y += rise*.07 + sin(t*1.7)*.0012;
          vec4 mv = modelViewMatrix*vec4(p, 1.);
          gl_Position = projectionMatrix*mv;
          float depth = -mv.z;
          gl_PointSize = clamp(aData.z*uH*.5*projectionMatrix[1][1]/depth, 1.5, 14.);
          float edge = smoothstep(0., .12, rise) * (1. - smoothstep(.8, 1., rise));   // fade only where it wraps
          vA = edge * smoothstep(.03, .08, depth) * (1. - smoothstep(.34, .5, depth)) * mix(.55, .95, aData.w);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - .5)*2.;
          float a = (1. - smoothstep(.15, 1., d)); a *= a;      // soft round mote
          if(a < .01) discard;
          gl_FragColor = vec4(vec3(1., .98, 1.), a * vA);
          #include <colorspace_fragment>
        }`,
    });
    return { geo: g, mat: m };
  }, [count]);

  useFrame((_, dt) => { mat.uniforms.uTime.value += dt; mat.uniforms.uH.value = height * dpr; });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={4} />;
}
