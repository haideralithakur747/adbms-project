import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import { COLORS, Studio } from './shared.jsx';
import { useTheme } from '../theme.js';

const fmt = (v) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(v);

function Bar({ x, h, label, value, active, onOver, onOut, top }) {
  const ref = useRef();
  useFrame((_, dt) => {
    const m = ref.current;
    const target = Math.max(h, 0.05);
    m.scale.y += (target - m.scale.y) * Math.min(1, dt * 4);
    m.position.y = m.scale.y / 2;
  });
  return <group position={[x, 0, 0]}>
    <RoundedBox ref={ref} args={[0.7, 1, 0.7]} radius={0.08} smoothness={4} onPointerOver={(e) => { e.stopPropagation(); onOver(); }} onPointerOut={onOut}>
      <meshPhysicalMaterial color={top ? COLORS.gold : active ? COLORS.mint : COLORS.green} emissive={active ? COLORS.green : '#5b3bb0'} emissiveIntensity={active ? 0.9 : 0.25} roughness={0.2} clearcoat={1} metalness={0.1} />
    </RoundedBox>
    <Html position={[0, -0.02, 1]} center distanceFactor={11} style={{ pointerEvents: 'none' }}><span className="bar3d-axis">{label}</span></Html>
    {active && <Html position={[0, h + 0.5, 0]} center distanceFactor={11} style={{ pointerEvents: 'none' }}><span className="bar3d-tip">{fmt(value)}</span></Html>}
  </group>;
}

function Chart({ data, dark }) {
  const [hover, setHover] = useState(-1);
  const max = useMemo(() => Math.max(...data.map((d) => Number(d.revenue)), 1), [data]);
  const topIdx = data.findIndex((d) => Number(d.revenue) === max && max > 0);
  const span = (data.length - 1) * 1.05;
  return <group position={[-span / 2, -1.1, 0]}>
    {data.map((d, i) => <Bar key={d.day + i} x={i * 1.05} h={(Number(d.revenue) / max) * 3.2} label={d.day} value={Number(d.revenue)} active={hover === i} top={i === topIdx} onOver={() => setHover(i)} onOut={() => setHover(-1)} />)}
    <mesh position={[span / 2, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[span + 2.2, 3]} /><meshStandardMaterial color={dark ? '#1b1338' : '#efe7ff'} roughness={0.6} metalness={0.05} transparent opacity={0.9} /></mesh>
    <gridHelper args={[span + 2.2, data.length * 2, ...(dark ? ['#6d4fc9', '#2c2058'] : ['#b9a3f0', '#dccff8'])]} position={[span / 2, -0.03, 0]} />
  </group>;
}

export default function SalesBars3D({ data }) {
  const [theme] = useTheme();
  return <Canvas dpr={[1, 1.75]} camera={{ position: [2.2, 3.0, 9.2], fov: 36 }}>
    <ambientLight intensity={0.5} />
    <pointLight position={[0, 6, 4]} intensity={40} color="#d9c8ff" />
    <pointLight position={[-6, 2, -2]} intensity={20} color="#ffb3d6" />
    <Studio />
    <Chart data={data} dark={theme === 'dark'} />
    <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.7} minPolarAngle={0.9} maxPolarAngle={1.45} minAzimuthAngle={-0.9} maxAzimuthAngle={0.9} />
  </Canvas>;
}
