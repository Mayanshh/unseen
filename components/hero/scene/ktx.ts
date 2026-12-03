import { DataTexture, FileLoader, Loader, LoadingManager, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping, SRGBColorSpace, NoColorSpace } from "three";
import { BASIS_PATH } from "../config";

/* eslint-disable @typescript-eslint/no-explicit-any */
let basis: Promise<any> | null = null;

/** Loads Basis' wasm transcoder once (self-hosted in /public/basis). */
function getBasis(): Promise<any> {
  return (basis ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${BASIS_PATH}basis_transcoder.js`;
    s.onload = async () => {
      try {
        const wasm = await (await fetch(`${BASIS_PATH}basis_transcoder.wasm`)).arrayBuffer();
        const B = await (window as any).BASIS({ wasmBinary: wasm });
        B.initializeBasis();
        resolve(B);
      } catch (e) { reject(e); }
    };
    s.onerror = () => reject(new Error("basis_transcoder.js failed to load"));
    document.head.appendChild(s);
  }));
}

export interface RgbaOpts { srgb: boolean; mips: boolean; anisotropy: number }

/**
 * Transcodes a KTX2 straight to RGBA8 and returns a mip-mapped DataTexture.
 * The atlases ship with ONE mip level; GPU-compressed 1-mip textures can't be trilinear/anisotropic filtered,
 * which is what made the room shimmer and look soft. Decoding to RGBA lets the GPU build a full mip chain.
 */
export class RgbaKTX2Loader extends Loader {
  opts: RgbaOpts = { srgb: true, mips: true, anisotropy: 16 };
  constructor(m?: LoadingManager) { super(m); }
  load(url: string, onLoad: (t: DataTexture) => void, _p?: unknown, onError?: (e: unknown) => void) {
    const fl = new FileLoader(this.manager); fl.setResponseType("arraybuffer");
    fl.load(url, async (buf) => {
      try {
        const B = await getBasis();
        const f = new B.KTX2File(new Uint8Array(buf as ArrayBuffer));
        if (!f.isValid()) throw new Error(`bad ktx2 ${url}`);
        const w = f.getWidth(), h = f.getHeight();
        f.startTranscoding();
        const out = new Uint8Array(f.getImageTranscodedSizeInBytes(0, 0, 0, 13));
        if (!f.transcodeImage(out, 0, 0, 0, 13, 0, -1, -1)) throw new Error(`transcode failed ${url}`);
        f.close(); f.delete();
        const o = this.opts;
        const t = new DataTexture(out, w, h, RGBAFormat, UnsignedByteType);
        t.colorSpace = o.srgb ? SRGBColorSpace : NoColorSpace;
        t.generateMipmaps = o.mips;
        t.minFilter = o.mips ? LinearMipmapLinearFilter : LinearFilter;
        t.magFilter = LinearFilter;
        t.wrapS = t.wrapT = ClampToEdgeWrapping;
        t.anisotropy = o.anisotropy;
        t.flipY = false;
        t.needsUpdate = true;
        onLoad(t);
      } catch (e) { onError ? onError(e) : console.error(e); }
    }, undefined, onError as never);
  }
}
