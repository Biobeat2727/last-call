import { Link } from 'react-router-dom';
import { NeonSign } from './components/NeonSign';

const DOORS = [
  { to: '/play', label: 'PLAY', sub: 'I have a phone and no shame', glow: '#FF3D8A' },
  { to: '/screen', label: 'BIG SCREEN', sub: 'Cast me to the TVs', glow: '#FFB021' },
  { to: '/host', label: 'HOST', sub: 'Hand me the microphone', glow: '#3DE8E0' },
];

export default function App() {
  return (
    <div className="min-h-full flex flex-col items-center justify-center gap-12 p-6">
      <div className="text-center">
        <NeonSign color="#FF3D8A" className="text-5xl sm:text-7xl">
          LAST CALL
        </NeonSign>
        <p className="mt-4 text-dim font-cond text-xl tracking-widest uppercase">
          Bar games · live host · bring a phone
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-5 w-full max-w-3xl">
        {DOORS.map((d) => (
          <Link
            key={d.to}
            to={d.to}
            className="flex-1 rounded-2xl border-2 border-line bg-panel p-6 text-center transition
              hover:-translate-y-1 hover:shadow-[0_0_30px_var(--door-glow)]"
            style={{ ['--door-glow' as any]: d.glow }}
          >
            <div className="font-display font-black text-3xl" style={{ color: d.glow }}>
              {d.label}
            </div>
            <div className="mt-2 text-dim text-sm">{d.sub}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
