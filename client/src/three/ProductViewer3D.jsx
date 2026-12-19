import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float, OrbitControls, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { Studio } from './shared.jsx';
import { productPhotoUrl } from '../components/ProductPhoto.jsx';

// Scale/offset a photo so it fills a surface of the given width/height ratio without stretching.
function coverFit(tex, target) {
  const { width, height } = tex.image; const a = width / height;
  tex.repeat.set(a > target ? target / a : 1, a > target ? 1 : a / target);
  tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
}

const PALETTE = ['#8b5cf6', '#f472b6', '#fb923c', '#38bdf8', '#34d399', '#facc15', '#a78bfa'];
const hash = (text) => [...String(text)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function wrap(ctx, text, maxWidth) {
  const lines = []; let line = '';
  for (const word of String(text).split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function labelTextureWide(product, color) {
  const canvas = document.createElement('canvas'); canvas.width = 820; canvas.height = 540;
  const ctx = canvas.getContext('2d'); ctx.textAlign = 'center';
  ctx.fillStyle = '#fbf8ff'; ctx.fillRect(0, 0, 820, 540);
  ctx.fillStyle = color; ctx.fillRect(0, 0, 820, 110);
  ctx.fillStyle = '#fff'; ctx.font = '700 40px sans-serif'; ctx.fillText(String(product.category_name || 'Dukaan360').toUpperCase(), 410, 72);
  ctx.fillStyle = '#2b2142'; ctx.font = '800 64px sans-serif';
  wrap(ctx, product.name, 700).forEach((l, i) => ctx.fillText(l, 410, 210 + i * 72));
  ctx.fillStyle = color; ctx.font = '800 70px sans-serif'; ctx.fillText(`Rs ${Number(product.selling_price).toLocaleString()}`, 410, 420);
  ctx.fillStyle = '#8f84a8'; ctx.font = '600 32px sans-serif'; ctx.fillText(product.sku || '', 410, 480);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function labelTexture(product, color) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f3ecff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 768);
  ctx.fillStyle = color; ctx.fillRect(0, 0, 512, 150);
  ctx.fillStyle = '#fff'; ctx.font = '700 34px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(product.category_name || 'Dukaan360').toUpperCase(), 256, 90);
  ctx.fillStyle = '#2b2142'; ctx.font = '800 58px sans-serif';
  wrap(ctx, product.name, 440).forEach((l, i) => ctx.fillText(l, 256, 270 + i * 70));
  ctx.fillStyle = color; ctx.font = '800 64px sans-serif';
  ctx.fillText(`Rs ${Number(product.selling_price).toLocaleString()}`, 256, 570);
  ctx.fillStyle = '#8f84a8'; ctx.font = '600 30px sans-serif';
  ctx.fillText(product.sku || '', 256, 640);
  ctx.fillStyle = '#2b2142';
  for (let i = 0; i < 28; i += 1) ctx.fillRect(96 + i * 11, 680, i % 3 === 0 ? 7 : 3, 56);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

const BOTTLE = /beverage|personal|household/i;

function Bottle({ texture, color }) {
  return <group>
    <mesh castShadow><cylinderGeometry args={[0.72, 0.72, 2.0, 48]} /><meshPhysicalMaterial color={color} roughness={0.08} metalness={0} clearcoat={1} clearcoatRoughness={0.05} transmission={0.35} thickness={1.2} ior={1.45} /></mesh>
    <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.735, 0.735, 1.25, 48, 1, true, -1.15, 2.3]} /><meshStandardMaterial map={texture} roughness={0.45} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 1.18, 0]} castShadow><cylinderGeometry args={[0.38, 0.72, 0.36, 48]} /><meshPhysicalMaterial color={color} roughness={0.08} clearcoat={1} transmission={0.35} thickness={1} /></mesh>
    <mesh position={[0, 1.55, 0]} castShadow><cylinderGeometry args={[0.24, 0.3, 0.45, 32]} /><meshPhysicalMaterial color={color} roughness={0.1} clearcoat={1} transmission={0.3} thickness={0.6} /></mesh>
    <mesh position={[0, 1.86, 0]} castShadow><cylinderGeometry args={[0.28, 0.28, 0.24, 32]} /><meshStandardMaterial color="#f5f1ea" roughness={0.35} metalness={0.15} /></mesh>
  </group>;
}

// The pack "flies in": it spins and scales up from nothing, then settles and floats.
function Pack({ product }) {
  const group = useRef();
  const t = useRef(0);
  const color = PALETTE[hash(product.category_name || product.name) % PALETTE.length];
  const isBottle = BOTTLE.test(product.category_name || '');
  const generated = useMemo(() => (isBottle ? labelTextureWide(product, color) : labelTexture(product, color)), [product, color, isBottle]);
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let live = true;
    new THREE.TextureLoader().load(productPhotoUrl(product.sku), (tex) => { if (live) { coverFit(tex, isBottle ? 1.52 : 0.667); setPhoto(tex); } }, undefined, () => {});
    return () => { live = false; };
  }, [product.sku, isBottle]);
  const texture = photo || generated;
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt * 0.9);
    const e = 1 - (1 - t.current) ** 4;
    const g = group.current;
    g.scale.setScalar(0.05 + 0.95 * e);
    g.position.z = (1 - e) * 5;
    g.rotation.y = (1 - e) * Math.PI * 2.2;
  });
  return <group ref={group}>
    <Float speed={1.4} floatIntensity={0.35} rotationIntensity={0.1}>
      {isBottle ? <group position={[0, -0.1, 0]}><Bottle texture={texture} color={color} /></group> : <>
        <RoundedBox args={[1.7, 2.4, 0.95]} radius={0.1} smoothness={6} castShadow>
          <meshPhysicalMaterial color={color} roughness={0.38} metalness={0.05} clearcoat={0.7} clearcoatRoughness={0.25} />
        </RoundedBox>
        <mesh position={[0, 0, 0.481]}><planeGeometry args={[1.5, 2.25]} /><meshStandardMaterial map={texture} roughness={0.5} /></mesh>
        <RoundedBox args={[1.74, 0.22, 0.99]} radius={0.06} smoothness={4} position={[0, 1.2, 0]}>
          <meshPhysicalMaterial color="#f5f1ea" roughness={0.25} clearcoat={1} />
        </RoundedBox>
      </>}
    </Float>
  </group>;
}

export default function ProductViewer3D({ product, dark }) {
  return <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 0.6, 6.6], fov: 36 }} gl={{ alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}>
    <ambientLight intensity={dark ? 0.35 : 0.7} />
    <pointLight position={[3, 3, 4]} intensity={30} color="#ffd2e8" />
    <pointLight position={[-4, -1, 3]} intensity={20} color="#c4b5fd" />
    <Studio />
    <Pack product={product} />
    <Sparkles count={40} scale={[6, 4, 3]} size={3} speed={0.4} color={dark ? '#c4b5fd' : '#a78bfa'} opacity={0.8} />
    <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.62, 0]} receiveShadow>
      <circleGeometry args={[2.6, 64]} />
      <meshPhysicalMaterial color={dark ? '#2a1d5c' : '#f3ecff'} roughness={0.25} metalness={0.1} clearcoat={0.6} />
    </mesh>
    <ContactShadows position={[0, -1.59, 0]} opacity={dark ? 0.6 : 0.35} scale={6} blur={2.4} far={3} color={dark ? '#000' : '#4c3a7a'} />
    <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={1.6} minPolarAngle={1.1} maxPolarAngle={1.9} />
  </Canvas>;
}
