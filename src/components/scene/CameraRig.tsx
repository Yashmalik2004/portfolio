"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cine, sampleShot, setPhase, type Shot } from "./timeline";

/** Aspect the keyframes were framed for. Narrower screens pull back and widen to fit. */
const DESIGN_ASPECT = 1.6;

/**
 * Drives the camera along the cinematic loop. Runs entirely inside useFrame: no React state,
 * so scrolling and UI updates never re-render the scene.
 */
export default function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const shot = useMemo<Shot>(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 35, phase: 0 }), []);
  const mouse = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const tmp = useMemo(() => ({ right: new THREE.Vector3(), up: new THREE.Vector3(), dir: new THREE.Vector3() }), []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  // Composition: on wide screens push the subject right (hero copy sits on the left);
  // on portrait screens lift it into the top half (hero copy sits at the bottom).
  useEffect(() => {
    const { width: w, height: h } = size;
    const aspect = w / h;
    if (w >= 1024 && aspect > 1.15) camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
    else if (aspect < 0.9) camera.setViewOffset(w, h, 0, h * 0.13, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((_, dt) => {
    if (cine.playing && !cine.reduced) cine.time += Math.min(dt, 0.1);
    sampleShot(cine.time, shot);
    setPhase(shot.phase);
    const o = cine.camOverride;
    if (o) {
      camera.position.set(o[0], o[1], o[2]);
      camera.lookAt(o[3], o[4], o[5]);
      camera.fov = o[6];
      camera.updateProjectionMatrix();
      return;
    }

    // Fit narrow viewports: split the correction between dolly and focal length.
    const aspect = size.width / size.height;
    const k = Math.sqrt(Math.max(1, DESIGN_ASPECT / aspect));
    camera.position.copy(shot.target).addScaledVector(tmp.dir.subVectors(shot.pos, shot.target), k);
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(shot.fov) / 2) * k));

    // Subtle pointer parallax + handheld drift, scaled by distance so close-ups stay steady.
    const m = mouse.current;
    m.sx = THREE.MathUtils.damp(m.sx, cine.reduced ? 0 : m.x, 2.5, dt);
    m.sy = THREE.MathUtils.damp(m.sy, cine.reduced ? 0 : m.y, 2.5, dt);
    const dist = camera.position.distanceTo(shot.target);
    const t = cine.time;
    const amp = dist * 0.025;
    tmp.dir.subVectors(shot.target, camera.position).normalize();
    tmp.right.crossVectors(tmp.dir, camera.up).normalize();
    tmp.up.crossVectors(tmp.right, tmp.dir).normalize();
    camera.position
      .addScaledVector(tmp.right, (m.sx + Math.sin(t * 0.7) * 0.15) * amp)
      .addScaledVector(tmp.up, (-m.sy * 0.6 + Math.sin(t * 0.53 + 1) * 0.12) * amp);

    camera.lookAt(shot.target);
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
