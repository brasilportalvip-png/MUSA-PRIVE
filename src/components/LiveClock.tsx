import { Clock } from 'lucide-react';
import { useServerNow } from '../lib/serverTime';
import { TIMEZONE } from '../constants';

const fmtDate = new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtTime = new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Data e hora oficiais (horário de Brasília), sincronizadas com o servidor. */
export default function LiveClock({ compact = false }: { compact?: boolean }) {
  const now = useServerNow();
  const d = new Date(now);
  return (
    <time
      dateTime={d.toISOString()}
      title="Horário oficial de Brasília (sincronizado com o servidor)"
      className="inline-flex items-center gap-2 text-[11px] font-semibold text-gray-300 tabular-nums"
    >
      <Clock size={13} className="text-musa-gold" />
      {!compact && <span className="capitalize">{fmtDate.format(d)}</span>}
      <span className="text-white">{fmtTime.format(d)}</span>
    </time>
  );
}
