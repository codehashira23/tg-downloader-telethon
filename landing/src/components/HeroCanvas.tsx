import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { usePrefersReducedMotion } from '../lib/motion';

interface HeroCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  onPhaseChange?: (phase: 'indexing' | 'ordered') => void;
}

const VERTEX_SHADER = `
  uniform float uProgress;
  uniform float uTime;
  uniform float uPixelRatio;

  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float t) {
    return 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 3.0);
  }

  void main() {
    float staggered = easeOutCubic(clamp((uProgress * 1.32) - aPhase * 0.32, 0.0, 1.0));

    // Gentle living drift when scattered, calm precision lock when assembled
    vec3 drift = vec3(
      sin(uTime * 0.55 + aPhase * 12.0) * 0.24,
      cos(uTime * 0.42 + aPhase * 9.0) * 0.24,
      sin(uTime * 0.35 + aPhase * 7.0) * 0.18
    ) * (1.0 - staggered * 0.9);

    // Subtle breathing ripple across the assembled shelf bars
    float wave = sin(position.x * 1.35 + uTime * 1.1) * 0.028 * staggered;

    vec3 mixedPos = mix(aScatter, position, staggered) + drift + vec3(0.0, wave, 0.0);

    vec4 mvPosition = modelViewMatrix * vec4(mixedPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthScale = 14.5 / max(-mvPosition.z, 1.5);
    gl_PointSize = clamp(aSize * uPixelRatio * depthScale, 1.2, 16.0);

    vColor = aColor;
    vAlpha = mix(0.32, 0.94, staggered);
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);
    float core = smoothstep(0.24, 0.0, d);
    vec3 col = vColor + vec3(0.26) * core;
    gl_FragColor = vec4(col, glow * vAlpha);
  }
`;

interface ShelfSpec {
  y: number;
  width: number;
  depth: number;
  height: number;
  accentHex: string;
}

const SHELVES: ShelfSpec[] = [
  { y: 1.48, width: 3.1, depth: 0.42, height: 0.24, accentHex: '#5E6AD2' },
  { y: 0.74, width: 4.15, depth: 0.46, height: 0.24, accentHex: '#8A94F0' },
  { y: 0.0, width: 3.7, depth: 0.44, height: 0.24, accentHex: '#E8ECF5' },
  { y: -0.74, width: 4.4, depth: 0.48, height: 0.24, accentHex: '#2DD4BF' },
  { y: -1.48, width: 2.85, depth: 0.4, height: 0.24, accentHex: '#5E6AD2' },
];

function buildShelfGeometry(count: number) {
  const target = new Float32Array(count * 3);
  const scatter = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const indigo = new THREE.Color('#5E6AD2');
  const teal = new THREE.Color('#2DD4BF');
  const slateWhite = new THREE.Color('#E8ECF5');

  const barCount = Math.floor(count * 0.87);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const isShelf = i < barCount;

    if (isShelf) {
      const shelfIdx = i % SHELVES.length;
      const shelf = SHELVES[shelfIdx];
      const accent = new THREE.Color(shelf.accentHex);

      // Give each bar a crisp "index pill" notch on the left (like 00001 -)
      const isIndexNotch = Math.random() < 0.19;
      let lx: number;
      if (isIndexNotch) {
        lx = -shelf.width * 0.5 + Math.random() * 0.58;
      } else {
        lx = -shelf.width * 0.5 + 0.74 + Math.random() * (shelf.width - 0.74);
      }

      // Snap particles closer to outer edges for razor-sharp architectural definition
      const edgeSnap = Math.random() < 0.48;
      const ly =
        shelf.y +
        (edgeSnap
          ? (Math.random() < 0.5 ? -1 : 1) * shelf.height * 0.46
          : (Math.random() - 0.5) * shelf.height);
      const lz = (Math.random() - 0.5) * shelf.depth;

      target[i3] = lx;
      target[i3 + 1] = ly;
      target[i3 + 2] = lz;

      const c = isIndexNotch
        ? shelfIdx === 3
          ? indigo
          : teal
        : Math.random() < 0.28
          ? slateWhite
          : accent;

      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
      sizes[i] = isIndexNotch ? 1.68 + Math.random() * 1.1 : 0.96 + Math.random() * 1.24;
      phases[i] = (shelfIdx * 0.15 + Math.random() * 0.24) % 1;
    } else {
      // Ambient ordered halo dust around the shelf
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.75 + Math.random() * 2.65;
      target[i3] = Math.cos(angle) * radius;
      target[i3 + 1] = (Math.random() - 0.5) * 4.1;
      target[i3 + 2] = Math.sin(angle) * radius * 0.62 - 0.85;

      const c = Math.random() < 0.4 ? teal : Math.random() < 0.72 ? indigo : slateWhite;
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
      sizes[i] = 0.65 + Math.random() * 0.88;
      phases[i] = Math.random();
    }

    // Scattered "noisy channel feed" sphere origin
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = 3.1 + Math.random() * 5.4;

    scatter[i3] = r * Math.sin(phi) * Math.cos(theta) * 1.25;
    scatter[i3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.9;
    scatter[i3 + 2] = r * Math.cos(phi) * 0.9;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(target, 3));
  geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  return geometry;
}

function buildShelfRails() {
  const vertices: number[] = [];

  for (const shelf of SHELVES) {
    const x0 = -shelf.width * 0.5 - 0.04;
    const x1 = shelf.width * 0.5 + 0.04;
    const yTop = shelf.y + shelf.height * 0.56;
    const yBot = shelf.y - shelf.height * 0.56;
    const zFront = shelf.depth * 0.54;

    // Front top hairline
    vertices.push(x0, yTop, zFront, x1, yTop, zFront);
    // Front bottom hairline
    vertices.push(x0, yBot, zFront, x1, yBot, zFront);
    // Vertical index-pill separator line
    const sepX = -shelf.width * 0.5 + 0.66;
    vertices.push(sepX, yBot, zFront, sepX, yTop, zFront);
    // End caps
    vertices.push(x0, yBot, zFront, x0, yTop, zFront);
    vertices.push(x1, yBot, zFront, x1, yTop, zFront);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geometry;
}

export function HeroCanvas({ scrollProgressRef, onPhaseChange }: HeroCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [webglFailed, setWebglFailed] = useState(false);
  const showFallback = reduced || webglFailed;

  useEffect(() => {
    if (showFallback) {
      onPhaseChange?.('ordered');
      return;
    }

    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      onPhaseChange?.('ordered');
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.15, 7.6);

    const isNarrow = window.innerWidth < 768;
    const count = isNarrow ? 4200 : 8800;
    const geometry = buildShelfGeometry(count);
    const railGeometry = buildShelfRails();

    const uniforms = {
      uProgress: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: pixelRatio },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const railMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
    });

    const group = new THREE.Group();
    const points = new THREE.Points(geometry, material);
    const rails = new THREE.LineSegments(railGeometry, railMaterial);
    group.add(points);
    group.add(rails);
    group.rotation.set(0.18, -0.34, 0.03);
    scene.add(group);

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      camera.aspect = w / h;
      // Fit neatly on compact mobile stages too
      camera.position.z = w < 420 ? 8.2 : 7.5;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
    };
    resize();
    window.addEventListener('resize', resize);

    let targetRotX = 0.18;
    let targetRotY = -0.34;
    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetRotY = -0.34 + nx * 0.28;
      targetRotX = 0.18 + ny * 0.18;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let inView = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    observer.observe(host);

    const startTime = performance.now();
    let lastNow = startTime;
    let rafId = 0;
    let announcedOrdered = false;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      if (!inView) return;

      const elapsed = (now - startTime) * 0.001;
      uniforms.uTime.value = elapsed;

      const introProgress = Math.min(elapsed / 1.9, 1.0);
      const scroll = scrollProgressRef.current;
      const targetProgress = Math.max(0.18, introProgress - scroll * 0.52);
      const progressAlpha = 1 - Math.exp(-5.8 * dt);
      uniforms.uProgress.value += (targetProgress - uniforms.uProgress.value) * progressAlpha;

      // Precision wireframe rails emerge gently as bars lock in
      const railTarget = Math.max(0, (uniforms.uProgress.value - 0.55) / 0.45) * 0.14;
      railMaterial.opacity = railTarget * (1 - scroll * 0.8);

      if (!announcedOrdered && (uniforms.uProgress.value > 0.88 || introProgress >= 1.0)) {
        announcedOrdered = true;
        onPhaseChange?.('ordered');
      }

      const rotAlpha = 1 - Math.exp(-3.4 * dt);
      group.rotation.y += (targetRotY + scroll * 0.35 - group.rotation.y) * rotAlpha;
      group.rotation.x += (targetRotX - scroll * 0.15 - group.rotation.x) * rotAlpha;
      group.position.y = Math.sin(elapsed * 0.55) * 0.065 - scroll * 0.45;

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(tick);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
      onPhaseChange?.('ordered');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      observer.disconnect();
      geometry.dispose();
      railGeometry.dispose();
      material.dispose();
      railMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [showFallback, scrollProgressRef, onPhaseChange]);

  if (showFallback) {
    return (
      <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
        <svg viewBox="0 0 420 260" className="w-full max-w-[420px] opacity-90">
          <defs>
            <linearGradient id="shelfBar" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5E6AD2" />
              <stop offset="100%" stopColor="#2DD4BF" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`translate(${54 + (i % 2) * 14}, ${36 + i * 40})`}>
              <rect
                x="0"
                y="0"
                width="44"
                height="16"
                rx="8"
                fill={i === 3 ? '#5E6AD2' : '#2DD4BF'}
                fillOpacity="0.9"
              />
              <rect
                x="56"
                y="0"
                width={260 - i * 18}
                height="16"
                rx="8"
                fill="url(#shelfBar)"
                fillOpacity={0.3 + (4 - i) * 0.1}
              />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return <div ref={hostRef} className="h-full w-full" aria-hidden="true" />;
}
