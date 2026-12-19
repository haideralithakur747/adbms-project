import { Environment, Lightformer } from '@react-three/drei';

export const COLORS = { green: '#8b5cf6', mint: '#c4b5fd', navy: '#3b2a63', gold: '#fbbf6a', violet: '#f472b6', rose: '#ff9f80' };

// Offline studio lighting — no HDR download needed.
export function Studio() {
  return <Environment resolution={256}>
    <Lightformer form="rect" intensity={3} color="#d9c8ff" position={[-5, 4, 3]} scale={[8, 3, 1]} />
    <Lightformer form="rect" intensity={2.2} color="#ffb3d6" position={[5, -1, 4]} scale={[6, 4, 1]} />
    <Lightformer form="ring" intensity={2} color="#ffd2b0" position={[0, 5, -4]} scale={5} />
    <Lightformer form="rect" intensity={1} color="#ffffff" position={[0, -5, 2]} scale={[10, 2, 1]} />
  </Environment>;
}
