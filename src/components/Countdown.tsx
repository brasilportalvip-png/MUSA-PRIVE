import { useServerNow } from '../lib/serverTime';
import { msRemaining, splitDuration, formatDateTimeBR } from '../constants';

/** Contagem regressiva ao vivo até o vencimento (horário oficial do servidor). */
export default function Countdown({ expiresAt, totalDays, compact = false }: { expiresAt: number | null; totalDays?: number; compact?: boolean }) {
  const now = useServerNow();
  const left = msRemaining(expiresAt, now);
  const d = splitDuration(left);
  const urgent = left > 0 && left < 3 * 86400000;
  const expired = left <= 0;
  const pct = totalDays ? Math.max(0, Math.min(100, (left / (totalDays * 86400000)) * 100)) : null;

  if (compact) {
    if (!expiresAt) return <span className="font-bold text-sky-300">Aguardando migração</span>;
    return (
      <span className={`tabular-nums font-bold ${expired ? 'text-red-400' : urgent ? 'text-orange-400' : 'text-emerald-400'}`}>
        {expired ? 'Vencido' : `${d.days}d ${String(d.hours).padStart(2, '0')}h ${String(d.minutes).padStart(2, '0')}m`}
      </span>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-4 gap-2 md:gap-3">
        {[['Dias', d.days], ['Horas', d.hours], ['Min', d.minutes], ['Seg', d.seconds]].map(([k, v]) => (
          <div key={k as string} className={`rounded-2xl py-3 md:py-4 text-center border ${expired ? 'border-red-500/30 bg-red-500/5' : urgent ? 'border-orange-500/30 bg-orange-500/5' : 'border-musa-gold/20 bg-musa-gold/5'}`}>
            <p className={`text-2xl md:text-4xl font-black tabular-nums ${expired ? 'text-red-400' : urgent ? 'text-orange-300' : 'text-white'}`}>{String(v).padStart(2, '0')}</p>
            <p className="text-[9px] uppercase tracking-widest font-black text-gray-500 mt-1">{k}</p>
          </div>
        ))}
      </div>
      {pct !== null && (
        <div className="h-1.5 bg-white/5 rounded-full mt-4 overflow-hidden">
          <div className={`h-full rounded-full transition-all ${urgent || expired ? 'bg-gradient-to-r from-red-500 to-orange-400' : 'bg-gradient-to-r from-musa-gold to-yellow-200'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {expiresAt && (
        <p className="text-xs text-gray-400 mt-3">
          {expired ? 'Venceu em' : 'Vence em'} <strong className="text-gray-200 capitalize">{formatDateTimeBR(expiresAt)}</strong> (horário de Brasília)
        </p>
      )}
    </div>
  );
}
