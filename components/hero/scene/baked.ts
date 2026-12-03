import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicMaterial, Texture } from "three";
import { ARCH_UV } from "../config";

/** Unlit material: lighting is already baked into the atlas. Fog still applies for depth haze. */
export const bakedMaterial = (map: Texture) => new MeshBasicMaterial({ map, side: DoubleSide, toneMapped: false });

/**
 * arch-dc.glb ships without UVs. arch.ktx2 contains the wall's front projection at ARCH_UV,
 * so project x/y onto that rect for the front/back faces; edge faces sample the grey-blue edge strip.
 */
export function withArchUV(src: BufferGeometry): BufferGeometry {
  const g = src.clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const front = Math.abs(nor.getZ(i)) > 0.5;
    if (front) {
      const tx = (pos.getX(i) - b.min.x) / (b.max.x - b.min.x);
      const ty = (b.max.y - pos.getY(i)) / (b.max.y - b.min.y);
      uv[i * 2] = ARCH_UV.u0 + tx * (ARCH_UV.u1 - ARCH_UV.u0);
      uv[i * 2 + 1] = ARCH_UV.v0 + ty * (ARCH_UV.v1 - ARCH_UV.v0);
    } else {
      uv[i * 2] = ARCH_UV.edge[0]; uv[i * 2 + 1] = ARCH_UV.edge[1];
    }
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return g;
}
