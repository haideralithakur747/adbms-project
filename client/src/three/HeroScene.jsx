import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

// ───────── deterministic randomness so the shelves look the same every visit
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const PACK = ['#d9402f', '#f2b705', '#2f7fd1', '#2e9e5b', '#f4f1ea', '#f07f1f', '#7c4fd6', '#e45a92', '#1f2a44'];
const WOOD = '#8b5a33';

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

function useTextures() {
  return useMemo(() => ({
    floor: canvasTex(512, 512, (g, w, h) => {
      const r = rng(5);
      for (let i = 0; i < 8; i += 1) {
        const l = 38 + r() * 10; g.fillStyle = `hsl(28 42% ${l}%)`; g.fillRect(0, (i * h) / 8, w, h / 8);
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, (i * h) / 8, w, 3);
        for (let k = 0; k < 40; k += 1) { g.fillStyle = `rgba(60,30,10,${r() * 0.09})`; g.fillRect(r() * w, (i * h) / 8 + r() * (h / 8), 40 + r() * 120, 1.5); }
        const off = r() * w; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(off, (i * h) / 8, 3, h / 8);
      }
    }, [3, 2]),
    awning: canvasTex(512, 128, (g, w, h) => {
      const n = 10; for (let i = 0; i < n; i += 1) { g.fillStyle = i % 2 ? '#f7f0e4' : '#7c4fd6'; g.fillRect((i * w) / n, 0, w / n + 1, h); }
      const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,255,255,.18)'); s.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    }),
    sign: canvasTex(1024, 256, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2d2150'); bg.addColorStop(1, '#1c1438'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e8c36a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#f3d27a'; g.textAlign = 'center'; g.font = '800 120px Georgia, serif'; g.fillText('DUKAAN 360', w / 2, 140);
      g.fillStyle = '#d9cdf5'; g.font = '600 34px sans-serif'; g.fillText('GENERAL  &  KIRYANA  STORE', w / 2, 200);
    }),
    chalk: canvasTex(256, 320, (g, w, h) => {
      g.fillStyle = '#23232b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5f1e8'; g.textAlign = 'center'; g.font = '700 38px sans-serif'; g.fillText('TODAY', w / 2, 54);
      g.font = '500 28px sans-serif'; ['Fresh milk', 'Eggs  Rs 330', 'Basmati  Rs 1850', 'Tea  Rs 265'].forEach((t, i) => g.fillText(t, w / 2, 110 + i * 46));
      g.fillStyle = '#f4a6c8'; g.font = '700 34px sans-serif'; g.fillText('OPEN ♥', w / 2, 296);
    }),
  }), []);
}

function Item({ kind, color, position, s = 1 }) {
  if (kind === 0) return <mesh position={position} scale={s} castShadow><boxGeometry args={[0.32, 0.46, 0.2]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>;
  if (kind === 1) return <mesh position={position} scale={s} castShadow><cylinderGeometry args={[0.13, 0.13, 0.34, 20]} /><meshStandardMaterial color={color} roughness={0.35} metalness={0.5} /></mesh>;
  return <group position={position} scale={s}>
    <mesh castShadow position={[0, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.42, 20]} /><meshPhysicalMaterial color={color} roughness={0.12} transmission={0.25} thickness={0.5} clearcoat={1} /></mesh>
    <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.05, 0.06, 0.12, 14]} /><meshStandardMaterial color={color} roughness={0.2} /></mesh>
    <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.055, 0.055, 0.05, 14]} /><meshStandardMaterial color="#f4f1ea" roughness={0.4} /></mesh>
  </group>;
}

function ShelfUnit({ position, width = 2.3, seed = 1 }) {
  const items = useMemo(() => {
    const r = rng(seed); const out = [];
    [0.45, 1.15, 1.85, 2.55].forEach((y) => {
      for (let x = -width / 2 + 0.3; x < width / 2 - 0.2; x += 0.3 + r() * 0.06) {
        const kind = Math.floor(r() * 3);
        out.push({ key: `${y}-${x}`, kind, color: PACK[Math.floor(r() * PACK.length)], p: [x, y + (kind === 0 ? 0.23 : kind === 1 ? 0.17 : 0.21), 0.05], s: 0.9 + r() * 0.25 });
      }
    });
    return out;
  }, [seed, width]);
  return <group position={position}>
    <mesh position={[-width / 2, 1.45, 0]} castShadow receiveShadow><boxGeometry args={[0.07, 3, 0.55]} /><meshStandardMaterial color={WOOD} roughness={0.7} /></mesh>
    <mesh position={[width / 2, 1.45, 0]} castShadow receiveShadow><boxGeometry args={[0.07, 3, 0.55]} /><meshStandardMaterial color={WOOD} roughness={0.7} /></mesh>
    {[0.2, 0.9, 1.6, 2.3, 3].map((y) => <mesh key={y} position={[0, y, 0]} castShadow receiveShadow><boxGeometry args={[width, 0.06, 0.55]} /><meshStandardMaterial color={WOOD} roughness={0.65} /></mesh>)}
    {items.map((i) => <Item key={i.key} kind={i.kind} color={i.color} position={i.p} s={i.s} />)}
  </group>;
}

function Crate({ position, fruit, rotation = 0 }) {
  const balls = useMemo(() => { const r = rng(fruit === '#e8731a' ? 9 : 21); return Array.from({ length: 14 }, (_, i) => [(r() - 0.5) * 0.72, 0.36 + r() * 0.05, (r() - 0.5) * 0.42, i]); }, [fruit]);
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.17, 0]} castShadow receiveShadow><boxGeometry args={[0.95, 0.34, 0.62]} /><meshStandardMaterial color="#a8794a" roughness={0.85} /></mesh>
    {[-0.3, 0, 0.3].map((x) => <mesh key={x} position={[x, 0.18, 0.315]}><boxGeometry args={[0.02, 0.28, 0.01]} /><meshStandardMaterial color="#6e4a28" /></mesh>)}
    {balls.map(([x, y, z, i]) => <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[0.095, 16, 16]} /><meshStandardMaterial color={fruit} roughness={0.45} /></mesh>)}
  </group>;
}

function Lamp({ x }) {
  return <group position={[x, 3.15, 0.2]}>
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.01, 0.01, 0.6, 6]} /><meshStandardMaterial color="#222" /></mesh>
    <mesh><coneGeometry args={[0.3, 0.26, 28, 1, true]} /><meshStandardMaterial color="#e9b24a" side={THREE.DoubleSide} roughness={0.35} metalness={0.5} /></mesh>
    <mesh position={[0, -0.06, 0]}><sphereGeometry args={[0.1, 16, 16]} /><meshStandardMaterial color="#fff2c8" emissive="#ffd88a" emissiveIntensity={3} /></mesh>
    <pointLight position={[0, -0.25, 0]} intensity={9} distance={7} color="#ffd9a0" castShadow={false} />
  </group>;
}

function Counter({ position }) {
  return <group position={position}>
    <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[2.3, 1, 0.8]} /><meshStandardMaterial color="#6b4428" roughness={0.6} /></mesh>
    <mesh position={[0, 1.03, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.07, 0.9]} /><meshPhysicalMaterial color="#efe6da" roughness={0.18} clearcoat={0.8} /></mesh>
    {[-0.8, -0.27, 0.27, 0.8].map((x) => <mesh key={x} position={[x, 0.5, 0.405]}><boxGeometry args={[0.46, 0.78, 0.01]} /><meshStandardMaterial color="#7c5232" roughness={0.6} /></mesh>)}
    {/* cash register */}
    <group position={[0.6, 1.07, 0]}>
      <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[0.46, 0.2, 0.4]} /><meshStandardMaterial color="#cfd3da" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, 0.36, -0.06]} rotation={[-0.35, 0, 0]} castShadow><boxGeometry args={[0.36, 0.26, 0.05]} /><meshStandardMaterial color="#1b1f2b" metalness={0.5} roughness={0.3} /></mesh>
      <mesh position={[0, 0.36, -0.034]} rotation={[-0.35, 0, 0]}><planeGeometry args={[0.3, 0.2]} /><meshStandardMaterial color="#9fe7c3" emissive="#5ed9a0" emissiveIntensity={0.9} /></mesh>
    </group>
    {/* basket + bag */}
    <mesh position={[-0.55, 1.2, 0]} castShadow><cylinderGeometry args={[0.24, 0.18, 0.26, 24, 1, true]} /><meshStandardMaterial color="#c58a4a" roughness={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh position={[-0.55, 1.08, 0]}><circleGeometry args={[0.18, 20]} /><meshStandardMaterial color="#a77138" /></mesh>
    <Item kind={0} color="#d9402f" position={[-0.2, 1.3, 0.1]} s={1.1} />
    <Item kind={2} color="#2e9e5b" position={[-0.35, 1.3, -0.12]} s={1.1} />
  </group>;
}

function Plant({ position }) {
  return <group position={position}>
    <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.2, 0.15, 0.4, 20]} /><meshStandardMaterial color="#c9694a" roughness={0.7} /></mesh>
    {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.9) * 0.1, 0.65, Math.sin(i * 0.9) * 0.1]} rotation={[Math.sin(i) * 0.5, i, Math.cos(i) * 0.5]} castShadow><sphereGeometry args={[0.16, 12, 12]} /><meshStandardMaterial color={i % 2 ? '#3f8f4e' : '#2f7a42'} roughness={0.7} /></mesh>)}
  </group>;
}

function Store() {
  const t = useTextures();
  return <group>
    {/* floor, back & side walls */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.3]} receiveShadow><planeGeometry args={[8.4, 6]} /><meshStandardMaterial map={t.floor} roughness={0.55} /></mesh>
    <mesh position={[0, 1.9, -2.7]} receiveShadow><boxGeometry args={[8.4, 3.8, 0.12]} /><meshStandardMaterial color="#efe2cf" roughness={0.9} /></mesh>
    <mesh position={[-4.2, 1.9, 0.3]} receiveShadow><boxGeometry args={[0.12, 3.8, 6]} /><meshStandardMaterial color="#e6d4bd" roughness={0.9} /></mesh>
    <mesh position={[0, 0.07, -2.62]}><boxGeometry args={[8.4, 0.14, 0.06]} /><meshStandardMaterial color="#7a5233" roughness={0.6} /></mesh>
    {/* ceiling beam + roof */}
    <mesh position={[0, 3.85, 0.3]} castShadow><boxGeometry args={[8.6, 0.14, 6.2]} /><meshStandardMaterial color="#5a3d27" roughness={0.8} /></mesh>
    {/* shelving */}
    <ShelfUnit position={[-2.5, 0, -2.3]} seed={3} />
    <ShelfUnit position={[0, 0, -2.3]} seed={11} />
    <ShelfUnit position={[2.5, 0, -2.3]} seed={17} />
    {/* left wall shelf row */}
    <group position={[-3.85, 0, -0.2]} rotation={[0, Math.PI / 2, 0]}><ShelfUnit position={[0, 0, 0]} width={2.4} seed={29} /></group>
    <Counter position={[1.9, 0, 0.9]} />
    <Crate position={[-1.9, 0, 1.7]} fruit="#e8731a" rotation={0.15} />
    <Crate position={[-0.85, 0, 1.95]} fruit="#c92d2d" rotation={-0.1} />
    <Plant position={[-3.5, 0, 2.2]} />
    {/* chalkboard */}
    <mesh position={[-3.0, 0.62, 2.3]} rotation={[-0.18, 0.4, 0]} castShadow><boxGeometry args={[0.7, 0.95, 0.05]} /><meshStandardMaterial map={t.chalk} roughness={0.9} /></mesh>
    {/* pendant lamps */}
    <Lamp x={-2.2} /><Lamp x={0.2} /><Lamp x={2.4} />
    {/* awning + sign */}
    <mesh position={[0, 3.55, 3.2]} rotation={[0.42, 0, 0]} castShadow><boxGeometry args={[8.6, 0.08, 1.7]} /><meshStandardMaterial map={t.awning} roughness={0.85} /></mesh>
    <mesh position={[0, 4.45, 2.0]} castShadow><boxGeometry args={[4.6, 1.1, 0.14]} /><meshStandardMaterial map={t.sign} roughness={0.5} metalness={0.1} /></mesh>
    <mesh position={[-2.2, 4.0, 2.0]}><boxGeometry args={[0.06, 0.5, 0.06]} /><meshStandardMaterial color="#222" /></mesh>
    <mesh position={[2.2, 4.0, 2.0]}><boxGeometry args={[0.06, 0.5, 0.06]} /><meshStandardMaterial color="#222" /></mesh>
    {/* pavement strip in front */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 4.8]} receiveShadow><planeGeometry args={[12, 4]} /><meshStandardMaterial color="#b9b2c4" roughness={0.9} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#3a2f55" roughness={1} /></mesh>
  </group>;
}

function Rig({ children }) {
  const g = useRef();
  useFrame(({ pointer, clock }, dt) => {
    const ty = -0.38 + pointer.x * 0.35 + Math.sin(clock.elapsedTime * 0.25) * 0.05;
    const tx = 0.02 - pointer.y * 0.08;
    g.current.rotation.y += (ty - g.current.rotation.y) * Math.min(1, dt * 2);
    g.current.rotation.x += (tx - g.current.rotation.x) * Math.min(1, dt * 2);
  });
  return <group ref={g}>{children}</group>;
}

export default function HeroScene({ variant = 'hero' }) {
  const card = variant === 'card';
  return <Canvas shadows dpr={[1, 1.6]} camera={{ position: card ? [0, 3.6, 14.5] : [0, 3.4, 13.5], fov: card ? 30 : 34 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }} onCreated={({ gl }) => { gl.toneMappingExposure = 1.05; }}>
    <ambientLight intensity={0.55} color="#ffe7cf" />
    <directionalLight position={[4, 7, 7]} intensity={2.1} color="#fff0dc" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-5} shadow-bias={-0.0004} />
    <Environment resolution={128}>
      <Lightformer form="rect" intensity={2.4} color="#fff1dc" position={[0, 5, 6]} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#cdb9ff" position={[-6, 2, 4]} scale={[3, 5, 1]} />
    </Environment>
    {card
      ? <><group position={[0, -1.1, 0]} scale={1.0}><Store /></group><OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.7} target={[0, 1.0, 0]} minPolarAngle={1.0} maxPolarAngle={1.5} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9} /></>
      : <Rig><group position={[0.1, -0.15, 0]} scale={0.6}><Store /></group></Rig>}
    <Sparkles count={26} scale={[7, 4, 5]} position={[0, 1.4, 1]} size={2} speed={0.25} color="#ffe0a8" opacity={0.55} />
  </Canvas>;
}
