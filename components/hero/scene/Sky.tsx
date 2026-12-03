import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, ShaderMaterial } from "three";
import { COLORS } from "../config";

/** Pastel gradient dome with soft streaky clouds; visible through the arches and the window. */
export function Sky() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide, depthWrite: false, fog: false,
        uniforms: {
          uTime: { value: 0 },
          uTop: { value: new Color(COLORS.skyTop) },
          uMid: { value: new Color(COLORS.skyMid) },
          uHor: { value: new Color(COLORS.skyHorizon) },
        },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `
          varying vec3 vD; uniform vec3 uTop,uMid,uHor; uniform float uTime;
          float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
          void main(){
            float y = clamp(vD.y,-.2,1.);
            vec3 c = mix(uHor,uMid,smoothstep(-.05,.28,y));
            c = mix(c,uTop,smoothstep(.2,.85,y));
            vec2 p = vec2(atan(vD.x,vD.z)*1.6 + uTime*.004, y*5.5);
            float cl = fbm(p*vec2(1.,2.4));
            cl = smoothstep(.45,.85,cl) * smoothstep(-.02,.2,y) * (1.-smoothstep(.55,.95,y));
            c = mix(c, vec3(1.,.95,.98), cl*.55);
            gl_FragColor = vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useFrame((_, dt) => { mat.uniforms.uTime.value += dt; });
  return (
    <mesh renderOrder={-10} frustumCulled={false} material={mat}>
      <sphereGeometry args={[4, 32, 16]} />
    </mesh>
  );
}
