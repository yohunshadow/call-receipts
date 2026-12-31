"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

function studioEnv() {
  const env = new THREE.Scene();
  const pl = new THREE.PlaneGeometry(1, 1);
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#c5ceda"), side: THREE.BackSide }),
  );
  env.add(room);
  const floor = new THREE.Mesh(pl, new THREE.MeshBasicMaterial({ color: new THREE.Color("#7d8794"), side: THREE.DoubleSide }));
  floor.scale.set(60, 60, 1);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  env.add(floor);

  const card = (col: THREE.Color, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(pl, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    m.lookAt(0, y, 0);
    env.add(m);
  };

  const W = new THREE.Color(6.2, 6.4, 7.0);
  const MINT = new THREE.Color(0.55, 2.3, 1.65);
  const PURPLE = new THREE.Color(1.7, 0.7, 2.6);
  const BLK = new THREE.Color("#040507");

  card(W, 1.7, 14, -7.5, 1, 3.5);
  card(W, 1.2, 14, 7.8, 1, 2.5);
  card(W.clone().multiplyScalar(0.85), 0.8, 14, 3.2, 1, -8.5);
  card(W.clone().multiplyScalar(0.75), 0.8, 14, -3.6, 1, -8.5);
  card(W.clone().multiplyScalar(0.55), 5, 7, 0, 1, 10);
  card(BLK, 4.6, 16, -9.5, 0, -1.5);
  card(BLK, 4.6, 16, 9.5, 0, -1);
  card(BLK, 3.0, 16, -5, 0, 9);
  card(BLK, 3.0, 16, 5.5, 0, 9);
  card(MINT, 0.4, 12, -6.2, 0, -6.2);
  card(PURPLE, 0.35, 12, 6.4, 0, -5.8);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.38, 16, 96), new THREE.MeshBasicMaterial({ color: W }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 9;
  env.add(ring);
  return env;
}

function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.14;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = studioEnv();
    scene.environment = pmrem.fromScene(env, 0.015).texture;
    scene.environmentIntensity = 1.15;
    scene.background = new THREE.Color("#F3F4F7");
    return () => {
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Backdrop({ word }: { word: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#F3F4F7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#111215";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '800 280px "Bricolage Grotesque", sans-serif';
      ctx.fillText(word, canvas.width / 2, canvas.height * 0.5);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [word]);

  return (
    <mesh position={[0, 0, -2.4]}>
      <planeGeometry args={[16, 8]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

const CARD_FONT = "/fonts/jakarta.ttf";

function Chip() {
  return (
    <group position={[-0.92, 0.08, 0.05]}>
      <RoundedBox args={[0.42, 0.32, 0.02]} radius={0.04} smoothness={4}>
        <meshPhysicalMaterial color="#ffffff" metalness={1} roughness={0.018} clearcoat={1} clearcoatRoughness={0.01} envMapIntensity={2.8} />
      </RoundedBox>
    </group>
  );
}

function CardMesh({ frozen, dragging }: { frozen: boolean; dragging: boolean }) {
  const group = useRef<THREE.Group>(null);
  const front = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const target = useRef({ x: 0.08, y: -0.22 });
  const current = useRef({ x: 0.08, y: -0.22 });

  const glass = useMemo(
    () => ({
      color: frozen ? "#e7eef6" : "#ffffff",
      metalness: 0,
      roughness: frozen ? 0.12 : 0.018,
      transmission: frozen ? 0.72 : 0.97,
      thickness: 1.45,
      ior: 1.54,
      dispersion: 2.5,
      clearcoat: 1,
      clearcoatRoughness: 0.01,
      specularIntensity: 1.6,
      attenuationColor: frozen ? "#d7e4ef" : "#eef7ff",
      attenuationDistance: frozen ? 1.4 : 5.5,
      envMapIntensity: 2.6,
      transparent: true,
    }),
    [frozen],
  );

  useFrame((_, dt) => {
    if (!group.current) return;
    if (!dragging) target.current.y += dt * 0.18;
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
      <RoundedBox args={[3.15, 1.98, 0.08]} radius={0.14} smoothness={8}>
        <meshPhysicalMaterial {...glass} />
      </RoundedBox>
      <mesh rotation={[Math.PI / 2.4, 0.2, 0.1]}>
        <torusGeometry args={[1.72, 0.018, 16, 96]} />
        <meshPhysicalMaterial color="#ffffff" metalness={1} roughness={0.018} clearcoat={1} envMapIntensity={2.8} />
      </mesh>
      <group ref={front}>
        <Chip />
        <Suspense fallback={null}>
          <Text font={CARD_FONT} position={[-1.28, 0.64, 0.06]} fontSize={0.15} color="#111215" anchorX="left" letterSpacing={0.08}>
            SAFE POCKET
          </Text>
          <Text font={CARD_FONT} position={[-1.28, 0.44, 0.06]} fontSize={0.09} color="#6d28d9" anchorX="left" letterSpacing={0.12}>
            VIRTUAL CARD
          </Text>
          <Text font={CARD_FONT} position={[-1.28, -0.38, 0.06]} fontSize={0.17} color="#111215" anchorX="left">
            ••••  4242
          </Text>
          <Text font={CARD_FONT} position={[-1.28, -0.62, 0.06]} fontSize={0.08} color="#0c7a58" anchorX="left" letterSpacing={0.1}>
            {frozen ? "FROZEN" : "ONLINE  USDC"}
          </Text>
        </Suspense>
      </group>
      <group ref={back} rotation={[0, Math.PI, 0]} visible={false}>
        <mesh position={[0, 0.42, 0.05]}>
          <boxGeometry args={[2.9, 0.34, 0.004]} />
          <meshStandardMaterial color="#111215" roughness={0.4} />
        </mesh>
        <mesh position={[0.45, -0.08, 0.05]}>
          <boxGeometry args={[1.7, 0.28, 0.004]} />
          <meshStandardMaterial color="#f7f4ea" roughness={0.5} />
        </mesh>
        <Suspense fallback={null}>
          <Text font={CARD_FONT} position={[1.2, -0.08, 0.056]} fontSize={0.08} color="#111215" anchorX="right">
            742
          </Text>
          <Text font={CARD_FONT} position={[-1.28, 0.12, 0.06]} fontSize={0.08} color="#0c7a58" anchorX="left" letterSpacing={0.12}>
            MAGNETIC STRIPE
          </Text>
          <Text font={CARD_FONT} position={[-1.28, -0.62, 0.06]} fontSize={0.09} color="#111215" anchorX="left" letterSpacing={0.1}>
            CALL RECEIPTS
          </Text>
        </Suspense>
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

  const cameraZ = narrow ? 8.6 : variant === "panel" ? 8.8 : 6.4;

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
        camera={{ position: [0, 0.05, cameraZ], fov: 28 }}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        onCreated={() => setReady(true)}
        style={{ position: "absolute", inset: 0 }}
      >
        <Studio />
        <Backdrop word="CALLS" />
        <directionalLight position={[-3, 4, 5]} intensity={1.45} />
        <directionalLight position={[4, 2, -4]} intensity={2.2} color="#dceeff" />
        <directionalLight position={[-4, -2, -3]} intensity={1.2} color="#e9d5ff" />
        <CardMesh frozen={frozen} dragging={dragging} />
      </Canvas>
    </div>
  );
}
