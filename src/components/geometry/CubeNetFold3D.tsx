import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Dir2D, NetAnalysis, NetTreeNode } from './cubeMath';

interface CubeNetFold3DProps {
  analysis: NetAnalysis;
  foldProgress: number; // 0 (flat net) .. 1 (closed 3D cube)
}

interface HingeBinding {
  pivot: THREE.Group;
  axis: 'x' | 'z';
  sign: 1 | -1;
}

const FACE_COLORS = ['#0ea5e9', '#0d9488', '#f59e0b', '#f43f5e', '#6366f1', '#10b981'];

export function CubeNetFold3D({ analysis, foldProgress }: CubeNetFold3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const foldRef = useRef(foldProgress);
  foldRef.current = foldProgress;

  const rebuildRef = useRef<((a: NetAnalysis) => void) | null>(null);

  useEffect(() => {
    rebuildRef.current?.(analysis);
  }, [analysis]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 420, container.clientHeight || 340);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 420) / Math.max(1, container.clientHeight || 340),
      0.1,
      80
    );

    scene.add(new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.25));
    const sun = new THREE.DirectionalLight('#fffbeb', 0.95);
    sun.position.set(6, 12, 8);
    scene.add(sun);

    const netRootGroup = new THREE.Group();
    scene.add(netRootGroup);

    const faceGeo = new THREE.BoxGeometry(0.95, 0.06, 0.95);
    const edgeGeo = new THREE.EdgesGeometry(faceGeo);
    const edgeMat = new THREE.LineBasicMaterial({ color: '#0f172a' });
    const warnMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      roughness: 0.45,
      emissive: '#7f1d1d',
      emissiveIntensity: 0.25,
    });
    const mats = FACE_COLORS.map(
      (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.36, metalness: 0.06 })
    );

    let hinges: HingeBinding[] = [];

    const buildNode = (node: NetTreeNode, faceIdxRef: { i: number }): THREE.Group => {
      const containerGroup = new THREE.Group();

      const mat = node.collides ? warnMat : mats[faceIdxRef.i % mats.length];
      faceIdxRef.i += 1;

      const mesh = new THREE.Mesh(faceGeo, mat);
      mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));
      containerGroup.add(mesh);

      for (const child of node.children) {
        const dir: Dir2D = child.dirFromParent ?? 'E';
        const pivot = new THREE.Group();
        const childWrap = buildNode(child, faceIdxRef);

        if (dir === 'E') {
          pivot.position.set(0.5, 0, 0);
          childWrap.position.set(0.5, 0, 0);
          hinges.push({ pivot, axis: 'z', sign: 1 });
        } else if (dir === 'W') {
          pivot.position.set(-0.5, 0, 0);
          childWrap.position.set(-0.5, 0, 0);
          hinges.push({ pivot, axis: 'z', sign: -1 });
        } else if (dir === 'S') {
          pivot.position.set(0, 0, 0.5);
          childWrap.position.set(0, 0, 0.5);
          hinges.push({ pivot, axis: 'x', sign: -1 });
        } else {
          pivot.position.set(0, 0, -0.5);
          childWrap.position.set(0, 0, -0.5);
          hinges.push({ pivot, axis: 'x', sign: 1 });
        }

        pivot.add(childWrap);
        containerGroup.add(pivot);
      }

      return containerGroup;
    };

    const rebuild = (a: NetAnalysis) => {
      while (netRootGroup.children.length > 0) {
        netRootGroup.remove(netRootGroup.children[0]);
      }
      hinges = [];
      if (!a.root) return;
      const tree = buildNode(a.root, { i: 0 });
      netRootGroup.add(tree);
    };

    rebuild(analysis);
    rebuildRef.current = rebuild;

    let yaw = 0.6;
    let pitch = 0.72;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lx) * 0.01;
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - ly) * 0.008, -1.2, 1.48);
      lx = e.clientX;
      ly = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = Math.max(1, container.clientHeight || 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let smoothFold = foldRef.current;

    const tick = () => {
      if (disposed) return;
      smoothFold = THREE.MathUtils.lerp(smoothFold, foldRef.current, 0.14);
      const angle = smoothFold * (Math.PI / 2);

      for (const h of hinges) {
        if (h.axis === 'z') h.pivot.rotation.z = h.sign * angle;
        else h.pivot.rotation.x = h.sign * angle;
      }

      netRootGroup.position.y = smoothFold * 0.5 - 0.15;

      const dist = 6.2 - smoothFold * 1.4;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.55,
        Math.cos(yaw) * Math.cos(pitch) * dist
      );
      camera.lookAt(0, smoothFold * 0.35, 0);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      faceGeo.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      warnMat.dispose();
      mats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full min-h-[300px] cursor-grab active:cursor-grabbing" />;
}
