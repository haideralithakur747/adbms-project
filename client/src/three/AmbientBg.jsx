import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';

function Shape({ position, color, kind, size }) {
  const ref = useRef();
  useFrame((_, dt) => { ref.current.rotation.x += dt * 0.12; ref.current.rotation.y += dt * 0.18; });
  return <Float speed={1} floatIntensity={2} position={position}>
    <mesh ref={ref} scale={size}>
      {kind === 0 ? <icosahedronGeometry args={[1, 0]} /> : kind === 1 ? <octahedronGeometry args={[1, 0]} /> : <torusGeometry args={[1, 0.28, 12, 40]} />}
      <meshStandardMaterial color={color} wireframe transparent opacity={0.35} />
    </mesh>
  </Float>;
}

export default function AmbientBg() {
  return <Canvas dpr={1} camera={{ position: [0, 0, 9], fov: 45 }} gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}>
    <Shape position={[-7, 3, -3]} color="#8b5cf6" kind={0} size={1.5} />
    <Shape position={[7.5, -2.5, -4]} color="#f472b6" kind={1} size={1.8} />
    <Shape position={[5.5, 3.6, -6]} color="#fbbf6a" kind={2} size={1.2} />
    <Shape position={[-5, -3.8, -5]} color="#8b5cf6" kind={2} size={1.4} />
    <Sparkles count={50} scale={[18, 10, 6]} size={2.2} speed={0.25} color="#c4a6ff" opacity={0.5} />
  </Canvas>;
}
