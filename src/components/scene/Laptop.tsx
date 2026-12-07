"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { highlights, profile } from "@/data/portfolio";
import { cine, LOOP, REVEAL_END, REVEAL_START } from "./timeline";
import { createScreen, onCamera, paintLaptop, SANS, MONO } from "./screens";

const LID_TILT = -0.26; // ~15° past vertical
const ALU = "#1d222e";

const PROFILE = { name: profile.name, role: profile.role, tagline: profile.tagline, highlights };

/**
 * Laptop on the desk. The display is a CanvasTexture that shows a terminal while Yash works
 * and plays the profile reveal when the camera arrives (synchronised with the timeline).
 */
export default function Laptop() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const screen = useMemo(() => createScreen(1600, 1000, gl.capabilities.getMaxAnisotropy()), [gl]);
  const last = useRef(-1);

  useEffect(() => {
    // Canvas text needs the web fonts loaded first, otherwise it falls back silently.
    Promise.all([
      document.fonts.load(`700 150px ${SANS}`),
      document.fonts.load(`600 54px ${SANS}`),
      document.fonts.load(`400 34px ${SANS}`),
      document.fonts.load(`500 30px ${MONO}`),
    ]).finally(() => { last.current = -1; invalidate(); });
    return () => screen.texture.dispose();
  }, [screen, invalidate]);

  const keys = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0165, 0.003, 0.0155), new THREE.MeshStandardMaterial({ color: "#0c0f16", roughness: 0.6 }), 14 * 5);
    const o = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 14; c++) {
        o.position.set(-0.13 + c * 0.02, 0.0095, -0.068 + r * 0.023);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
    return m;
  }, []);

  useFrame(() => {
    const t = cine.time;
    const lt = ((t % LOOP) + LOOP) % LOOP;
    // Profile shows from just before the close-up until the camera is far away again.
    const showing = lt > REVEAL_START && lt < REVEAL_END + 9;
    const reveal = showing ? Math.max(0.001, (lt - REVEAL_START) / 4.5) : 0;
    const close = cine.phase === 3 || cine.phase === 4;
    // Throttle redraws: smooth while in close-up, a few fps otherwise.
    const fps = close ? 30 : 6;
    const slot = Math.floor(t * fps);
    if (slot === last.current || !onCamera(screen)) return;
    last.current = slot;
    paintLaptop(screen, t, reveal, PROFILE);
    screen.texture.needsUpdate = true;
  });

  return (
    <group position={[0, 0.755, -0.42]}>
      {/* base */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[0.34, 0.016, 0.235]} />
        <meshStandardMaterial color={ALU} metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.0082, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 0.11]} />
        <meshStandardMaterial color="#07090e" roughness={0.8} />
      </mesh>
      <primitive object={keys} />
      {/* trackpad */}
      <mesh position={[0, 0.0083, 0.075]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.11, 0.065]} />
        <meshStandardMaterial color="#262c3a" metalness={0.6} roughness={0.25} />
      </mesh>
      {/* keyboard backlight */}
      <mesh position={[0, 0.0084, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.29, 0.1]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.05} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* lid, hinged at the back edge */}
      <group position={[0, 0.008, -0.1175]} rotation={[LID_TILT, 0, 0]}>
        <mesh castShadow position={[0, 0.1125, -0.004]}>
          <boxGeometry args={[0.34, 0.225, 0.008]} />
          <meshStandardMaterial color={ALU} metalness={0.85} roughness={0.32} />
        </mesh>
        {/* logo on the back of the lid */}
        <mesh position={[0, 0.115, -0.0085]} rotation={[0, Math.PI, 0]}>
          <ringGeometry args={[0.011, 0.015, 32]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
        {/* display */}
        <mesh position={[0, 0.11, 0.0005]} onBeforeRender={screen.markSeen}>
          <planeGeometry args={[0.32, 0.2]} />
          <meshBasicMaterial map={screen.texture} toneMapped={false} color="#e8e8e8" />
        </mesh>
        {/* glass: picks up specular highlights from the room lights */}
        <mesh position={[0, 0.112, 0.0012]}>
          <planeGeometry args={[0.332, 0.218]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.015} roughness={0.05} metalness={0} clearcoat={1} envMapIntensity={0.15} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
