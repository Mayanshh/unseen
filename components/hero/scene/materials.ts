import { Color, DoubleSide, MeshStandardMaterial, Texture, CanvasTexture, RepeatWrapping, LinearFilter } from "three";
import { SCENE } from "../config";

const NOISE = /* glsl */ `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

interface ClayOpts { roughness?: number; grain?: number; scale?: number; wet?: number }

/** Plaster/clay: world-space stucco grain + damp darkening near the waterline. */
export function clayMaterial(color: string, o: ClayOpts = {}) {
  const { roughness = 0.94, grain = 0.07, scale = 1500, wet = 0.2 } = o;
  const m = new MeshStandardMaterial({ color: new Color(color), roughness, metalness: 0, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: grain };
    s.uniforms.uScale = { value: scale };
    s.uniforms.uWet = { value: wet };
    s.uniforms.uWaterY = { value: SCENE.waterY };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP;\nuniform float uGrain,uScale,uWet,uWaterY;\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         float g = vn(vWP*uScale)*.6 + vn(vWP*uScale*2.7)*.4;
         diffuseColor.rgb *= 1. + (g-.5)*uGrain*2.;
         float wetM = 1. - smoothstep(0., .012, vWP.y - uWaterY);
         diffuseColor.rgb *= 1. - wetM*uWet;`
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (g-.5)*.12, 0., 1.);");
  };
  m.customProgramCacheKey = () => `clay-${grain}-${scale}-${wet}`;
  return m;
}

/** tileable soft-noise used to wobble the water reflection */
export function makeRippleTexture(size = 256): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * size, y = rnd() * size, r = 6 + rnd() * 26;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      const v = rnd() > 0.5 ? 255 : 0;
      g.addColorStop(0, `rgba(${v},${v},${v},0.28)`);
      g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearFilter;
  return t;
}
