import { useLoader, useThree } from "@react-three/fiber";
import { RgbaKTX2Loader } from "./ktx";
import type { Texture } from "three";

/** Baked atlas / lookup texture: RGBA8 with a full mip chain + max anisotropy (see ktx.ts). `mips:false` for flipbooks/matcaps. */
export function useBaked(url: string, opts: { color?: boolean; mips?: boolean } = {}): Texture {
  const maxAniso = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  return useLoader(RgbaKTX2Loader, url, (l) => {
    (l as RgbaKTX2Loader).opts = { srgb: opts.color !== false, mips: opts.mips !== false, anisotropy: Math.min(16, maxAniso) };
  }) as Texture;
}
