import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, PlaneGeometry, Vector2, Vector3 } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { COLORS, QUALITY, SCENE, type QualityTier } from "../config";

/**
 * Pool surface = planar reflection (three's Reflector) with a custom shader:
 * drifting ripple normals wobble the mirror image (mostly sideways, so columns smear into the
 * vertical streaks seen in the reference), a small spiral blur softens it, a fresnel term keeps the
 * water lavender at steep angles and mirror-like at grazing ones, and sun glints sparkle on crests.
 */
const WaterShader = {
  name: "HeroWater",
  uniforms: {
    color: { value: null as unknown },
    tDiffuse: { value: null as unknown },
    textureMatrix: { value: null as unknown },
    uTime: { value: 0 },
    uBase: { value: new Color(COLORS.water) },
    uFogColor: { value: new Color(COLORS.fog) },
    uFog: { value: new Vector2(0.16, 1.15) },
    uBlur: { value: 1 },
    uRock: { value: new Vector3(...SCENE.rockRing) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    void main(){
      vUv = textureMatrix * vec4(position, 1.);
      vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uBase, uFogColor, uRock; uniform vec2 uFog; uniform sampler2D tDiffuse; uniform float uTime, uBlur;
    varying vec4 vUv; varying vec3 vWorld;
    float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
    // analytic slope of one travelling sine ripple (smooth everywhere → no blocky patches)
    void rip(inout vec2 g, vec2 p, vec2 d, float k, float sp, float a){ g += d * (a * cos(dot(p, d) * k + uTime * sp)); }
    vec2 slope(vec2 p){
      vec2 g = vec2(0.);
      // crests run mostly along x, so the mirror image is displaced in short horizontal wobbles
      rip(g, p, normalize(vec2( .20, 1.)),  420., 1.10, .55);
      rip(g, p, normalize(vec2(-.35, 1.)),  690., 1.45, .38);
      rip(g, p, normalize(vec2( .60, .8)),  980., 1.90, .26);
      rip(g, p, normalize(vec2(1.,  .15)),  310., .70, .30);
      rip(g, p, normalize(vec2(-.9, .30)), 1300., 2.30, .16);
      rip(g, p, normalize(vec2( .10, 1.)), 1900., 2.80, .09);
      // concentric rings radiating from the hero rock
      vec2 dr = p - uRock.xy; float d = length(dr) + 1e-5;
      float ring = exp(-max(d - uRock.z, 0.) * 38.) * smoothstep(uRock.z*.6, uRock.z, d);
      g += (dr/d) * (cos(d*1500. - uTime*2.1) * .55 * ring);
      return g;
    }
    void main(){
      vec2 p = vWorld.xz;
      // slow swirl that bends the whole mirror: the big organic streaks in the reference
      vec2 sw = vec2(vn(p*vec2(9.,14.) + vec2(uTime*.030, 0.)), vn(p*vec2(11.,8.) - vec2(0., uTime*.025))) - .5;
      vec2 g = slope(p + sw*.012);
      vec2 uv = vUv.xy / vUv.w;
      // ripples must READ: crests wobble the mirror vertically (horizontal banding) + sideways, swirl bends it in big streaks
      uv += vec2(g.x*.8 + g.y*.35, g.y*1.0 - g.x*.25) * vec2(.0105, .0125) + sw * vec2(.016, .010);

      vec3 refl = vec3(0.);
      for(int i=0;i<12;i++){
        float fi=float(i)+.5, r=sqrt(fi/12.), a=fi*2.39996;
        refl += texture2D(tDiffuse, uv + vec2(cos(a)*.0022, sin(a)*.0060)*r*uBlur).rgb;
      }
      refl /= 12.;

      vec3 V = normalize(cameraPosition - vWorld);
      float fres = .62 + .34*pow(1. - clamp(V.y, 0., 1.), 3.);
      vec3 col = mix(uBase, refl*vec3(.95,.92,1.0), fres);
      // lit ripple facets: slope against a low sun gives the visible light/dark banding of the reference
      float facet = dot(normalize(vec2(.35,.94)), g);
      col *= 1. + facet*.11;
      col += vec3(1.,.95,.98) * smoothstep(.55, 1.15, facet) * .13;

      // pale sun-glint sheets (warped, low-frequency) + sparkle on steep crests
      float sh = vn((p + sw*.03)*vec2(22.,9.) + vec2(uTime*.05, -uTime*.03));
      col += vec3(1.,.93,.97) * smoothstep(.58,.92, sh) * .17;
      col += vec3(1.,.96,.98) * smoothstep(.55,.9, length(g)*.6) * .05;

      float d = length(cameraPosition - vWorld);
      col = mix(col, uFogColor, smoothstep(uFog.x, uFog.y, d));
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
};

export function Water({ quality }: { quality: QualityTier }) {
  const gl = useThree((s) => s.gl);
  const res = QUALITY[quality].reflect;

  const refl = useMemo(() => {
    const r = new Reflector(new PlaneGeometry(SCENE.waterSize, SCENE.waterSize), {
      textureWidth: res, textureHeight: Math.round(res / 2), clipBias: 0.0004, multisample: 0,
      shader: WaterShader as never,
    });
    r.rotation.x = -Math.PI / 2; r.position.y = SCENE.waterY;
    return r;
  }, [res, gl, quality]);

  useEffect(() => () => { refl.geometry.dispose(); (refl.material as { dispose: () => void }).dispose(); refl.getRenderTarget().dispose(); }, [refl]);
  useFrame((_, dt) => { const u = (refl.material as unknown as { uniforms: Record<string, { value: number }> }).uniforms; u.uTime.value += dt; });

  return <primitive object={refl} />;
}
