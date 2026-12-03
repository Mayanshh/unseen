"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Mesh, NoToneMapping } from "three";
import { COLORS, QUALITY, CAMERA, HERO_VIEW, type QualityTier } from "../config";
import type { HeroState } from "../state";
import { World } from "./World";
import { Post } from "./Post";
import { useHeadlineTexture } from "./useHeadlineTexture";
import { preloadModels } from "./useLayout";

preloadModels();

/** Fires once: textures transcoded, shaders compiled, first frames drawn. */
function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await gl.compileAsync(scene, camera); } catch { /* ignore */ }
      gl.render(scene, camera);
      requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && onReady()));
    })();
    return () => { cancelled = true; };
  }, [gl, scene, camera, onReady]);
  return null;
}

export interface SceneProps { state: HeroState; active: boolean; onReady: () => void; onQuality?: (q: QualityTier) => void }

export default function Scene({ state, active, onReady, onQuality }: SceneProps) {
  const [quality, setQuality] = useState<QualityTier>("high");
  const sphereRef = useRef<Mesh>(null);
  const headline = useHeadlineTexture(true);

  const set = useCallback((q: QualityTier) => { state.quality = q; setQuality(q); onQuality?.(q); }, [state, onQuality]);
  const down = () => set(quality === "high" ? "medium" : "low");
  const up = () => set(quality === "low" ? "medium" : "high");

  return (
    <Canvas
      dpr={[1, QUALITY[quality].dpr]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: CAMERA.fov, near: CAMERA.near, far: CAMERA.far, position: [...HERO_VIEW.pos] }}
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: "high-performance", toneMapping: NoToneMapping }}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      <color attach="background" args={[COLORS.fog]} />
      <fog attach="fog" args={[COLORS.fog, 0.16, 1.15]} />
      <PerformanceMonitor ms={400} iterations={12} threshold={0.5} onDecline={down} onIncline={up} flipflops={2} onFallback={() => set("medium")} />
      <Suspense fallback={null}>
        <World state={state} quality={quality} sphereRef={sphereRef} />
        <Ready onReady={onReady} />
      </Suspense>
      <Post state={state} headline={headline} sphereRef={sphereRef} />
    </Canvas>
  );
}
