import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import {
  X, RefreshCw, Search, Crown, Gem, Zap, Sparkles, Flag, BadgeCheck, Ban, Trash2, PauseCircle, PlayCircle,
  Plus, Minus, Loader2, DollarSign, Users, AlertTriangle, Clock, Send, ScrollText, LayoutGrid, Wand2, Newspaper, Edit2,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { api } from '../lib/api';
import { useServerNow } from '../lib/serverTime';
import Countdown from './Countdown';
import LiveClock from './LiveClock';
import { PLANS, PLAN_ORDER, PlanId, normalizePlanId, toMillis, formatDateTimeBR } from '../constants';

const PLAN_ICON: Record<PlanId, any> = { elite_seo: Crown, vip: Gem, turbo: Zap, free: Sparkles };

export default function AdminDashboard({ onClose, onOpenProfile, onEditProfile }: { onClose: () => void; onOpenProfile: (p: any) => void; onEditProfile?: (p: any) => void }) {
  const now = useServerNow();
  const [tab, setTab] = useState<'anuncios' | 'denuncias' | 'pagamentos' | 'auditoria'>('anuncios');
  const [profiles, setProfiles] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [q, setQ] = useState('');
  const [planF, setPlanF] = useState<'all' | PlanId>('all');
  const [statusF, setStatusF] = useState('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadStats = () => api('/api/admin/stats').then(setStats).catch((e) => setMsg(e.message));

  useEffect(() => {
    loadStats();
    const subs = [
      onSnapshot(collection(db, 'profiles'), (s) => setProfiles(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onSnapshot(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(200)), (s) => setReports(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'payments'), orderBy('at', 'desc'), limit(200)), (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'auditlog'), orderBy('at', 'desc'), limit(200)), (s) => setAudit(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
    ];
    return () => subs.forEach((u) => u());
  }, []);

  const act = async (action: string, payload: any = {}, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(`${action}-${payload.profileId || payload.reportId || ''}`);
    setMsg(null);
    try {
      const r = await api('/api/admin/action', { body: { action, ...payload } });
      setMsg(
        action === 'runExpiry' ? `Rotina executada: ${r.restored || 0} devolvidos ao ar, ${r.migrated} migrados, ${r.expired} vencidos (escondidos, nada apagado).`
        : action === 'indexnow' ? `${r.sent} URLs enviadas ao Bing/IndexNow.`
        : action === 'postNow' ? `${r.skipped ? `O post de hoje já existe: /novidades/${r.slug}` : `Post do dia publicado (${r.angle}, ${r.source === 'ia' ? 'Musa IA' : 'texto-modelo'}, ${r.coverInfo || 'capa'}): /novidades/${r.slug}${r.error ? ` — aviso da IA: ${r.error}` : ''}`}${r.covers ? ` · Capas em posts antigos: ${r.covers.done || 0}${r.covers.skipped ? ` (${r.covers.skipped})` : ''}${r.covers.notes?.length ? ` (${r.covers.notes.join('; ')})` : ''}` : ''}`
        : action === 'aiBackfill' ? `Musa IA: ${r.done} de ${r.pending} anúncios atualizados.`
        : action === 'aiRefresh' ? (r.source === 'ia' ? 'SEO do anúncio reescrito pela Musa IA.' : `SEO atualizado com texto-modelo${r.error ? ` (IA: ${r.error})` : ''}.`)
        : action === 'verify' && r.referralRewarded ? 'Verificado. A anunciante que indicou ganhou 3 dias de destaque.'
        : 'Ação concluída.');
      loadStats();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(null);
    }
  };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return profiles
      .filter((p) => planF === 'all' || normalizePlanId(p.planId || p.planType) === planF)
      .filter((p) => statusF === 'all' || (p.status || 'legado') === statusF)
      .filter((p) => !t || [p.name, p.location, p.phone, p.id, p.userId].some((v) => String(v || '').toLowerCase().includes(t)))
      .sort((a, b) => (toMillis(a.expiresAt) || 0) - (toMillis(b.expiresAt) || 0));
  }, [profiles, q, planF, statusF]);

  const openReports = reports.filter((r) => r.status === 'open');

  return (
    <div className="fixed inset-0 z-[75] bg-musa-black overflow-y-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] font-black text-musa-gold flex items-center gap-2"><Crown size={12} /> Administração</p>
            <h1 className="text-3xl font-bold font-serif">Painel Admin</h1>
            <LiveClock />
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => act('runExpiry', {}, 'Executar agora a rotina de migração/vencimento/exclusão?')} disabled={!!busy} className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-musa-gold text-black text-xs font-black uppercase tracking-widest">
              {busy === 'runExpiry-' ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />} Rodar vencimentos
            </button>
            <button onClick={() => act('indexnow')} disabled={!!busy} className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-xs font-black uppercase tracking-widest"><Send size={14} /> Enviar ao Bing</button>
            <button onClick={() => act('postNow')} disabled={!!busy} title="Publica o post estratégico de hoje (se ainda não existir)" className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-musa-gold/40 text-musa-gold text-xs font-black uppercase tracking-widest">{busy === 'postNow-' ? <Loader2 size={14} className="animate-spin" /> : <Newspaper size={14} />} Post do dia</button>
            <button onClick={() => act('postNow', { force: true }, 'Refazer o post de hoje? O texto atual será substituído.')} disabled={!!busy} className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-xs font-black uppercase tracking-widest"><RefreshCw size={14} /> Refazer post</button>
            <button onClick={() => act('aiBackfill')} disabled={!!busy} title="Aplica a Musa IA nos anúncios que ainda não têm SEO da IA" className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-xs font-black uppercase tracking-widest">{busy === 'aiBackfill-' ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />} Musa IA nos anúncios</button>
            <a href="/novidades" target="_blank" rel="noopener" className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-xs font-black uppercase tracking-widest"><Newspaper size={14} /> Ver novidades</a>
            <button onClick={loadStats} className="p-2.5 rounded-full border border-white/15" aria-label="Atualizar"><RefreshCw size={15} /></button>
            <button onClick={onClose} className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-xs font-bold"><X size={14} /> Fechar</button>
          </div>
        </div>

        {msg && <div className="mb-5 p-3.5 rounded-2xl bg-white/5 border border-white/10 text-sm flex justify-between">{msg}<button onClick={() => setMsg(null)}><X size={14} /></button></div>}

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
          <Stat icon={LayoutGrid} label="Anúncios" value={stats?.totalProfiles ?? profiles.length} />
          {PLAN_ORDER.map((p) => <Stat key={p} icon={PLAN_ICON[p]} label={`${PLANS[p].short} ativos`} value={stats?.byPlan?.[p] ?? '—'} />)}
          <Stat icon={DollarSign} label="Receita 30d" value={stats ? `R$ ${Number(stats.revenue30d).toFixed(0)}` : '—'} />
          <Stat icon={AlertTriangle} label="Vencem em 7d" value={stats?.expiring7d ?? '—'} tone="text-orange-400" />
        </div>

        <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
          {([['anuncios', `Anúncios (${profiles.length})`, LayoutGrid], ['denuncias', `Denúncias (${openReports.length})`, Flag], ['pagamentos', 'Pagamentos', DollarSign], ['auditoria', 'Auditoria', ScrollText]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap ${tab === id ? 'bg-musa-gold text-black' : 'bg-white/5 text-gray-300'}`}><Icon size={14} /> {label}</button>
          ))}
        </div>

        {tab === 'anuncios' && (
          <>
            <div className="flex flex-wrap gap-3 mb-5">
              <label className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2 flex-1 min-w-[220px]">
                <Search size={15} className="text-gray-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, cidade, telefone, ID..." className="bg-transparent outline-none text-sm w-full" />
              </label>
              <select value={planF} onChange={(e) => setPlanF(e.target.value as any)} className="bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm">
                <option value="all">Todos os planos</option>
                {PLAN_ORDER.map((p) => <option key={p} value={p}>{PLANS[p].short}</option>)}
              </select>
              <select value={statusF} onChange={(e) => setStatusF(e.target.value)} className="bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm">
                <option value="all">Todos os status</option>
                <option value="active">No ar</option>
                <option value="expired">Vencidos</option>
                <option value="pending_payment">Aguardando plano</option>
                <option value="suspended">Suspensos</option>
                <option value="legado">Legado (não migrado)</option>
              </select>
            </div>
            <div className="space-y-3">
              {list.map((p) => {
                const pid = normalizePlanId(p.planId || p.planType);
                const I = PLAN_ICON[pid];
                const exp = toMillis(p.expiresAt);
                const k = (a: string) => busy === `${a}-${p.id}`;
                return (
                  <div key={p.id} className="glass rounded-2xl p-4 grid md:grid-cols-[64px_1.3fr_1fr_auto] gap-4 items-center">
                    <button onClick={() => onOpenProfile(p)} className="w-16 h-20 rounded-xl overflow-hidden bg-black"><img src={p.image || p.images?.[0]} alt="" className="w-full h-full object-cover" /></button>
                    <div className="min-w-0">
                      <p className="font-bold truncate flex items-center gap-2">{p.name}, {p.age} {p.verified && <BadgeCheck size={14} className="text-emerald-400" />}</p>
                      <p className="text-xs text-gray-400 truncate">{p.location} • {p.phone}</p>
                      <p className="text-[11px] mt-1 flex items-center gap-2"><I size={12} className="text-musa-gold" /> {PLANS[pid].short} • <span className="uppercase font-black text-gray-400">{p.status || 'legado'}</span> • {p.stats?.views || 0} visitas</p>
                    </div>
                    <div className="text-xs">
                      <Countdown expiresAt={exp} compact />
                      <p className="text-gray-500 mt-1">{exp ? formatDateTimeBR(exp) : 'sem prazo (será migrado)'}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      {onEditProfile && (
                        <button type="button" onClick={() => onEditProfile(p)} title="Editar anúncio (fotos, textos, dados)" className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-musa-gold text-black text-xs font-black"><Edit2 size={13} /> Editar</button>
                      )}
                      <select defaultValue="" onChange={(e) => { if (e.target.value) act('setPlan', { profileId: p.id, planId: e.target.value }); e.target.value = ''; }} className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs">
                        <option value="">Plano…</option>
                        {PLAN_ORDER.map((x) => <option key={x} value={x}>{PLANS[x].short}</option>)}
                      </select>
                      <Btn title="+30 dias" onClick={() => act('extend', { profileId: p.id, days: 30 })} loading={k('extend')}><Plus size={13} />30d</Btn>
                      <Btn title="+7 dias" onClick={() => act('extend', { profileId: p.id, days: 7 })}><Plus size={13} />7d</Btn>
                      <Btn title="-7 dias" onClick={() => act('extend', { profileId: p.id, days: -7 })}><Minus size={13} />7d</Btn>
                      <Btn title={p.verified ? 'Remover verificação' : 'Verificar'} onClick={() => act('verify', { profileId: p.id, value: !p.verified })}><BadgeCheck size={13} className={p.verified ? 'text-emerald-400' : ''} /></Btn>
                      {p.status === 'suspended'
                        ? <Btn title="Reativar" onClick={() => act('unsuspend', { profileId: p.id })}><PlayCircle size={13} /></Btn>
                        : <Btn title="Suspender" onClick={() => act('suspend', { profileId: p.id, reason: prompt('Motivo da suspensão:') || '' })}><PauseCircle size={13} /></Btn>}
                      <Btn title="Banir (telefone, aparelho e conta)" danger onClick={() => act('ban', { profileId: p.id, reason: prompt('Motivo do banimento:') || '' }, 'Banir esta pessoa? Telefone, aparelho e conta ficarão bloqueados.')}><Ban size={13} /></Btn>
                      <Btn title="Refazer SEO com a Musa IA" onClick={() => act('aiRefresh', { profileId: p.id })} loading={k('aiRefresh')}><Wand2 size={13} className={p.ai?.source === 'ia' ? 'text-musa-gold' : ''} /></Btn>
                      <Btn title="Excluir" danger onClick={() => act('delete', { profileId: p.id }, `Excluir definitivamente "${p.name}"?`)}><Trash2 size={13} /></Btn>
                    </div>
                  </div>
                );
              })}
              {!list.length && <p className="text-center text-gray-500 py-10">Nenhum anúncio encontrado.</p>}
            </div>
          </>
        )}

        {tab === 'denuncias' && (
          <div className="space-y-3">
            {reports.map((r) => {
              const p = profiles.find((x) => x.id === r.profileId);
              return (
                <div key={r.id} className={`glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 ${r.priority === 'urgent' && r.status === 'open' ? 'border border-red-500/50' : ''}`}>
                  <div>
                    <p className="font-bold">{p?.name || r.profileId} <span className={`ml-2 text-[10px] uppercase font-black px-2 py-0.5 rounded-full ${r.priority === 'urgent' ? 'bg-red-600' : 'bg-white/10'}`}>{r.reason}</span></p>
                    <p className="text-xs text-gray-400">{r.details || 'sem detalhes'} • {toMillis(r.createdAt) ? formatDateTimeBR(toMillis(r.createdAt)!) : ''}</p>
                  </div>
                  <div className="flex gap-2">
                    {p && <Btn onClick={() => onOpenProfile(p)}>Ver</Btn>}
                    {p && <Btn onClick={() => act('suspend', { profileId: p.id, reason: `denúncia: ${r.reason}` })}><PauseCircle size={13} /> Suspender</Btn>}
                    {r.status === 'open' ? <Btn onClick={() => act('resolveReport', { reportId: r.id })}>Resolver</Btn> : <span className="text-xs text-emerald-400 font-bold">resolvida</span>}
                  </div>
                </div>
              );
            })}
            {!reports.length && <p className="text-center text-gray-500 py-10">Nenhuma denúncia. 🎉</p>}
          </div>
        )}

        {tab === 'pagamentos' && (
          <div className="glass rounded-2xl divide-y divide-white/5">
            {payments.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-mono text-xs text-gray-400">#{p.id}</span>
                <span>{PLANS[normalizePlanId(p.planId)].short}</span>
                <span>R$ {Number(p.amount || 0).toFixed(2)}</span>
                <span className={p.applied && !p.reversed ? 'text-emerald-400' : 'text-orange-300'}>{p.reversed ? 'estornado' : p.applied ? 'aplicado' : p.flag || p.status}</span>
                <span className="text-gray-500 text-xs">{toMillis(p.at) ? formatDateTimeBR(toMillis(p.at)!) : ''}</span>
              </div>
            ))}
            {!payments.length && <p className="text-center text-gray-500 py-10">Sem pagamentos.</p>}
          </div>
        )}

        {tab === 'auditoria' && (
          <div className="glass rounded-2xl divide-y divide-white/5 text-xs">
            {audit.map((a) => (
              <div key={a.id} className="p-3 flex flex-wrap gap-3">
                <span className="text-gray-500 w-44">{toMillis(a.at) ? formatDateTimeBR(toMillis(a.at)!) : ''}</span>
                <span className="font-bold text-musa-gold">{a.action}</span>
                <span className="text-gray-400 font-mono">{a.target}</span>
                <span className="text-gray-500 font-mono truncate">{a.actor}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] text-gray-600 mt-10 text-center">Horário do servidor: {formatDateTimeBR(now)}</p>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone = 'text-musa-gold' }: { icon: any; label: string; value: any; tone?: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <Icon size={16} className={tone} />
      <p className="text-2xl font-black mt-2">{value}</p>
      <p className="text-[10px] uppercase tracking-widest font-black text-gray-500">{label}</p>
    </div>
  );
}

function Btn({ children, onClick, title, danger, loading }: { children: React.ReactNode; onClick: () => void; title?: string; danger?: boolean; loading?: boolean }) {
  return (
    <button title={title} onClick={onClick} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${danger ? 'border-red-500/30 text-red-300 hover:bg-red-500/20' : 'border-white/10 hover:border-musa-gold/60'}`}>
      {loading ? <Loader2 size={13} className="animate-spin" /> : children}
    </button>
  );
}
