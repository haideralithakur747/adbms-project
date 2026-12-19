import { Link } from 'react-router-dom';

// Pointer-driven 3D tilt with a moving glare; falls back to a flat card for touch/reduced motion.
export function tiltHandlers() {
  return {
    onPointerMove(e) {
      if (e.pointerType === 'touch') return;
      const el = e.currentTarget; const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width; const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
      el.style.setProperty('--rx', `${(0.5 - py) * 14}deg`);
      el.style.setProperty('--mx', `${px * 100}%`);
      el.style.setProperty('--my', `${py * 100}%`);
    },
    onPointerLeave(e) {
      const el = e.currentTarget;
      el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg');
    },
  };
}

export function TiltLink({ className = '', children, ...props }) {
  return <Link className={`tilt ${className}`} {...tiltHandlers()} {...props}>{children}</Link>;
}
