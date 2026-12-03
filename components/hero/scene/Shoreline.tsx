import { useMemo } from "react";
import { DoubleSide, ShaderMaterial } from "three";
import { SCENE, SHORELINE, TEXTURES } from "../config";
import { useBaked } from "./useBaked";

/** Optional: projects ao.ktx2 top-down onto the water as soft contact/shoreline darkening. */
export function Shoreline() {
  const ao = useBaked(TEXTURES.ao, { color: false });
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uAo: { value: ao }, uRect: { value: [SHORELINE.x0, SHORELINE.z0, SHORELINE.x1, SHORELINE.z1] }, uK: { value: SHORELINE.strength } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader: `varying vec3 vW; uniform sampler2D uAo; uniform vec4 uRect; uniform float uK;
      void main(){ vec2 uv=(vW.xz-uRect.xy)/(uRect.zw-uRect.xy); if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) discard;
        float a = texture2D(uAo, uv).r; gl_FragColor = vec4(.35,.28,.4, (1.-a)*uK); }`,
  }), [ao]);
  return <mesh rotation-x={-Math.PI / 2} position-y={SCENE.waterY + 0.00004} material={mat} renderOrder={2}><planeGeometry args={[SCENE.waterSize, SCENE.waterSize]} /></mesh>;
}
