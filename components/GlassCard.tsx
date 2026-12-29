"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, MeshTransmissionMaterial, RoundedBox } from "@react-three/drei";
import { Suspense, useMemo, useRef, useState } from "react";
import * as THREE from "three";

function makeFaceTexture(frozen: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 1024, 640);
  ctx.fillStyle = frozen ? "rgba(232,238,245,0.55)" : "rgba(255,255,255,0.18)";
  ctx.fillRect(0, 0, 1024, 640);
  ctx.fillStyle = "#111215";
  ctx.font = "700 54px sans-serif";
  ctx.fillText("SAFE POCKET", 64, 110);
  ctx.font = "500 28px sans-serif";
  ctx.fillStyle = "#9945FF";
  ctx.fillText("VIRTUAL CARD", 64, 160);
  ctx.fillStyle = "#22d39a";
  ctx.fillRect(64, 250, 120, 86);
  ctx.fillStyle = "#111215";
  ctx.font = "500 42px monospace";
  ctx.fillText("••••  4242", 64, 470);
  ctx.font = "400 24px monospace";
  ctx.fillText(frozen ? "FROZEN" : "ONLINE  ·  USDC", 64, 530);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function CardMesh({ frozen, dragging }: { frozen: boolean; dragging: boolean }) {
  const group = useRef<THREE.Group>(null);
  const target = useRef({ x: 0.18, y: -0.35 });
  const current = useRef({ x: 0.18, y: -0.35 });
  const face = useMemo(() => makeFaceTexture(frozen), [frozen]);

  useFrame((_, dt) => {
    if (!group.current) return;
    if (!dragging) target.current.y += dt * 0.16;
    current.current.x += (target.current.x - current.current.x) * 0.08;
    current.current.y += (target.current.y - current.current.y) * 0.08;
    group.current.rotation.x = current.current.x;
    group.current.rotation.y = current.current.y;
  });

  return (
    <group
      ref={group}
      onPointerDown={(e) => {
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const origin = { ...target.current };
        const move = (ev: PointerEvent) => {
          target.current.y = origin.y + (ev.clientX - startX) * 0.01;
          target.current.x = origin.x + (ev.clientY - startY) * 0.01;
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
    >
      <RoundedBox args={[3.35, 2.12, 0.1]} radius={0.14} smoothness={6}>
        <MeshTransmissionMaterial
          backside
          samples={4}
          resolution={256}
          transmission={frozen ? 0.45 : 1}
          thickness={0.65}
          roughness={frozen ? 0.48 : 0.08}
          ior={1.45}
          chromaticAberration={0.04}
          anisotropy={0.1}
          distortion={frozen ? 0.2 : 0.05}
          distortionScale={0.2}
          temporalDistortion={0}
          color={frozen ? "#e8eef4" : "#ffffff"}
          attenuationColor={frozen ? "#d7e3ee" : "#f4faff"}
          attenuationDistance={frozen ? 0.8 : 3.5}
        />
      </RoundedBox>
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[3.05, 1.88]} />
        <meshBasicMaterial map={face} transparent opacity={0.92} />
      </mesh>
      <mesh position={[0, 0, -0.056]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.05, 1.88]} />
        <meshBasicMaterial map={face} transparent opacity={0.92} />
      </mesh>
    </group>
  );
}

export function GlassCard({ frozen = false }: { frozen?: boolean }) {
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className="hero-stage"
      data-stage="true"
      onPointerDown={() => setDragging(true)}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
    >
      <div className="hero-word">GLASS</div>
      {!ready ? <div className="glass-fallback" /> : null}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.4], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => setReady(true)}
        style={{ position: "absolute", inset: 0 }}
      >
        <color attach="background" args={["#f3f4f7"]} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[-3, 4, 5]} intensity={1.6} />
        <directionalLight position={[4, -1, 2]} intensity={1.2} color="#9945FF" />
        <directionalLight position={[-2, -2, 3]} intensity={0.9} color="#22d39a" />
        <Suspense fallback={null}>
          <CardMesh frozen={frozen} dragging={dragging} />
          <Environment preset="city" />
        </Suspense>
      </Canvas>
      <div className="corner" style={{ bottom: 8, left: "50%", transform: "translateX(-50%)" }}>
        Drag to rotate
      </div>
    </div>
  );
}
