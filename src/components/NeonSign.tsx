import { ReactNode } from 'react';

/** The hub's signature: a neon tube sign that flickers on, then idles with a low buzz. */
export function NeonSign({
  children,
  color = '#FF3D8A',
  className = '',
  flicker = true,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
  flicker?: boolean;
}) {
  return (
    <h1
      className={`font-neon neon ${flicker ? 'sign-on' : ''} ${className}`}
      style={{ ['--glow' as any]: color }}
    >
      {children}
    </h1>
  );
}
