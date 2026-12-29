"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Text } from "@react-three/drei";
import { Suspense, useRef, useState } from "react";
import * as THREE from "three";

function CardMesh({ frozen, dragging }: { frozen: boolean; dragging: boolean }) {
  const group = useRef<THREE.Group>(null);
  const target = useRef({ x: 0.12, y: -0.28 });
  const current = useRef({ x: 0.12, y: -0.28 });

  useFrame((_, dt) => {
    if (!group.current) return;
    if (!dragging) target.current.y += dt * 0.12;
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
      <RoundedBox args={[3.15, 1.98, 0.06]} radius={0.14} smoothness={8}>
        <meshPhysicalMaterial
          color="#ffffff"
          metalness={0}
          roughness={frozen ? 0.34 : 0.04}
          transmission={frozen ? 0.4 : 0.96}
          thickness={1.2}
          ior={1.52}
          clearcoat={1}
          clearcoatRoughness={frozen ? 0.25 : 0.03}
          attenuationColor={frozen ? "#d7e4ef" : "#f4fbff"}
          attenuationDistance={frozen ? 0.8 : 5}
          envMapIntensity={2.4}
          transparent
          opacity={1}
        />
      </RoundedBox>
      <mesh position={[-0.92, 0.12, 0.046]}>
        <boxGeometry args={[0.38, 0.28, 0.015]} />
        <meshPhysicalMaterial color="#22d39a" metalness={0.35} roughness={0.25} />
      </mesh>
      <Text
        position={[-1.28, 0.64, 0.05]}
        fontSize={0.16}
        color="#111215"
        anchorX="left"
        anchorY="middle"
        letterSpacing={0.08}
      >
        SAFE POCKET
      </Text>
      <Text
        position={[-1.28, 0.44, 0.05]}
        fontSize={0.1}
        color="#9945FF"
        anchorX="left"
        anchorY="middle"
        letterSpacing={0.12}
      >
        VIRTUAL CARD
      </Text>
      <Text
        position={[-1.28, -0.38, 0.05]}
        fontSize={0.18}
        color="#111215"
        anchorX="left"
        anchorY="middle"
      >
        ••••  4242
      </Text>
      <Text
        position={[-1.28, -0.62, 0.05]}
        fontSize={0.09}
        color="#3b4250"
        anchorX="left"
        anchorY="middle"
        letterSpacing={0.1}
      >
        {frozen ? "FROZEN" : "ONLINE  USDC"}
      </Text>
    </group>
  );
}

export function GlassCard({
  frozen = false,
  variant = "panel",
}: {
  frozen?: boolean;
  variant?: "hero" | "panel";
}) {
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className={variant === "hero" ? "hero-stage" : "panel-stage"}
      data-stage="true"
      onPointerDown={() => setDragging(true)}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
    >
      {!ready ? <div className="glass-fallback" /> : null}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.1], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => setReady(true)}
        style={{ position: "absolute", inset: 0 }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[-3, 4, 5]} intensity={1.5} />
        <directionalLight position={[4, 1, 3]} intensity={1.4} color="#9945FF" />
        <directionalLight position={[-3, -2, 2]} intensity={1.1} color="#22d39a" />
        <Suspense fallback={null}>
          <CardMesh frozen={frozen} dragging={dragging} />
          <Environment resolution={256}>
            <Lightformer intensity={3} position={[0, 4, 2]} scale={[8, 2, 1]} />
            <Lightformer intensity={1.4} color="#9945FF" position={[4, 0, 2]} scale={[2, 6, 1]} />
            <Lightformer intensity={1.2} color="#22d39a" position={[-4, -1, 2]} scale={[2, 6, 1]} />
            <Lightformer intensity={0.6} position={[0, -3, 1]} scale={[8, 2, 1]} />
          </Environment>
        </Suspense>
      </Canvas>
    </div>
  );
}
