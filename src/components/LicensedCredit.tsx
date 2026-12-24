import { Music } from 'lucide-react';
import { useEffect, useState } from 'react';
import { historicalAudio } from '../game/historicalAudio';

/** On-screen credit while the licensed demo instrumental plays. */
export function LicensedCredit() {
  const [credit, setCredit] = useState(() => historicalAudio.getState().licensedCredit);
  useEffect(() => historicalAudio.subscribe((s) => setCredit(s.licensedCredit)), []);
  if (!credit) return null;
  return (
    <div className="pointer-events-none fixed bottom-2 left-1/2 z-[90] -translate-x-1/2 flex items-center gap-2 rounded-full bg-black/70 whitespace-nowrap px-4 py-1.5 text-[11px] font-bold text-amber-100 shadow-lg ring-1 ring-amber-400/40">
      <Music className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
      <span>{credit}</span>
    </div>
  );
}
