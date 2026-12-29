"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Text } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

function Chip() {
  return (
    <group position={[-0.92, 0.08, 0.038]}>
      <RoundedBox args={[0.42, 0.32, 0.012]} radius={0.04} smoothness={4}>
        <meshPhysicalMaterial
          color="#d7b56a"
          metalness={0.85}
          roughness={0.22}
          clearcoat={0.6}
        />
      </RoundedBox>
      {[-0.1, 0, 0.1].map((y) => (
        <mesh key={y} position={[0, y, 0.008]}>
          <boxGeometry args={[0.34, 0.012, 0.004]} />
          <meshStandardMaterial color="#8a6a32" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.008]}>
        <boxGeometry args={[0.012, 0.24, 0.004]} />
        <meshStandardMaterial color="#8a6a32" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

function CardMesh({
  frozen,
  dragging,
}: {
  frozen: boolean;
  dragging: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const front = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const target = useRef({ x: 0.08, y: -0.22 });
  const current = useRef({ x: 0.08, y: -0.22 });
  const glass = useMemo(
    () => ({
      color: frozen ? "#d7e4ef" : "#f4fbff",
      metalness: 0,
      roughness: frozen ? 0.22 : 0.03,
      transmission: frozen ? 0.5 : 0.92,
      thickness: 0.55,
      ior: 1.52,
      clearcoat: 1,
      clearcoatRoughness: frozen ? 0.18 : 0.02,
      iridescence: frozen ? 0.25 : 1,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [140, 480] as [number, number],
      attenuationColor: frozen ? "#c9d7e4" : "#cfe4ff",
      attenuationDistance: frozen ? 1.0 : 2.8,
      envMapIntensity: 2.8,
      transparent: true,
    }),
    [frozen],
  );

  useFrame((_, dt) => {
    if (!group.current) return;
    if (!dragging) target.current.y += dt * 0.1;
    current.current.x += (target.current.x - current.current.x) * 0.08;
    current.current.y += (target.current.y - current.current.y) * 0.08;
    group.current.rotation.x = current.current.x;
    group.current.rotation.y = current.current.y;
    const showFront = Math.cos(current.current.y) >= 0;
    front.current?.traverse((obj) => {
      obj.visible = showFront;
    });
    back.current?.traverse((obj) => {
      obj.visible = !showFront;
    });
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
      <RoundedBox args={[3.15, 1.98, 0.045]} radius={0.14} smoothness={8}>
        <meshPhysicalMaterial {...glass} />
      </RoundedBox>
      <group ref={front}>
      <Chip />
      <Text position={[-1.28, 0.64, 0.04]} fontSize={0.15} color="#ffffff" outlineWidth={0.012} outlineColor="#0b0d12" anchorX="left" letterSpacing={0.08}>
        SAFE POCKET
      </Text>
      <Text position={[-1.28, 0.44, 0.04]} fontSize={0.09} color="#efe6ff" outlineWidth={0.01} outlineColor="#0b0d12" anchorX="left" letterSpacing={0.12}>
        VIRTUAL CARD
      </Text>
      <Text position={[-1.28, -0.38, 0.04]} fontSize={0.17} color="#ffffff" outlineWidth={0.012} outlineColor="#0b0d12" anchorX="left">
        ••••  4242
      </Text>
      <Text position={[-1.28, -0.62, 0.04]} fontSize={0.08} color="#d8ffef" outlineWidth={0.01} outlineColor="#0b0d12" anchorX="left" letterSpacing={0.1}>
        {frozen ? "FROZEN" : "ONLINE  USDC"}
      </Text>
      </group>

      <group ref={back} rotation={[0, Math.PI, 0]} visible={false}>
        <mesh position={[0, 0.42, 0.03]}>
          <boxGeometry args={[3.15, 0.38, 0.004]} />
          <meshStandardMaterial color="#141820" roughness={0.4} />
        </mesh>
        <mesh position={[0.55, -0.18, 0.03]}>
          <boxGeometry args={[1.7, 0.28, 0.004]} />
          <meshStandardMaterial color="#f4f1e6" roughness={0.5} />
        </mesh>
        <Text position={[1.28, -0.18, 0.036]} fontSize={0.08} color="#1a1d24" anchorX="right">
          742
        </Text>
        <Text position={[-1.28, -0.62, 0.03]} fontSize={0.09} color="#f4f6fb" anchorX="left" letterSpacing={0.1}>
          CALL RECEIPTS
        </Text>
        <Text position={[-1.28, 0.12, 0.04]} fontSize={0.08} color="#d8ffef" outlineWidth={0.008} outlineColor="#0b0d12" anchorX="left" letterSpacing={0.12}>
          MAGNETIC STRIPE
        </Text>
      </group>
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
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = matchMedia("(max-width: 700px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const cameraZ = narrow ? 8.4 : variant === "panel" ? 7.3 : 6.1;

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
        key={cameraZ}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.05, cameraZ], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => setReady(true)}
        style={{ position: "absolute", inset: 0 }}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[-3, 4, 5]} intensity={1.8} />
        <directionalLight position={[4, 1, 3]} intensity={1.6} color="#9945FF" />
        <directionalLight position={[-3, -2, 2]} intensity={1.3} color="#22d39a" />
        <Suspense fallback={null}>
          <CardMesh frozen={frozen} dragging={dragging} />
          <Environment resolution={256}>
            <Lightformer intensity={4} position={[0, 4, 2]} scale={[8, 2, 1]} />
            <Lightformer intensity={2.2} color="#9945FF" position={[4, 0, 2]} scale={[2, 6, 1]} />
            <Lightformer intensity={1.8} color="#22d39a" position={[-4, -1, 2]} scale={[2, 6, 1]} />
            <Lightformer intensity={1.2} color="#ffffff" position={[0, -3, 1]} scale={[8, 2, 1]} />
            <Lightformer intensity={1.4} color="#7ad7ff" position={[2, 2, -3]} scale={[4, 4, 1]} />
          </Environment>
        </Suspense>
      </Canvas>
    </div>
  );
}
