import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  X, Plus, Edit2, Trash2, Eye, MessageCircle, Crown, Gem, Zap, Sparkles, AlertTriangle, CheckCircle2,
  Loader2, Mail, Power, ExternalLink, CreditCard, User, ShieldCheck, Clock, LogOut,
} from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '../lib/AuthContext';
import { db, auth, enviarConfirmacaoEmail, sendPasswordResetEmail, updateProfile } from '../lib/firebase';
import { api } from '../lib/api';
import { useServerNow } from '../lib/serverTime';
import Countdown from './Countdown';
import GrowthPanel from './GrowthPanel';
import { PLANS, PAID_PLANS, PlanId, normalizePlanId, toMillis, formatDateTimeBR, SUPPORT_WHATSAPP_LINK, TRIAL_DAYS } from '../constants';

interface Props {
  onClose: () => void;
  onEditProfile: (profile: any) => void;
  onShowCreateAd: () => void;
  onOpenProfile: (p: any) => void;
}

const PLAN_ICON: Record<PlanId, any> = { elite_seo: Crown, vip: Gem, turbo: Zap, free: Sparkles };

export default function UserDashboard({ onClose, onEditProfile, onShowCreateAd, onOpenProfile }: Props) {
  const { user, profile: userDoc, logout, checarEmail } = useAuth();
  const now = useServerNow();
  const [tab, setTab] = useState<'anuncio' | 'pagamentos' | 'conta'>('anuncio');
  const [ads, setAds] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any>(null);
  const [name, setName] = useState(user?.displayName || '');

  useEffect(() => {
    const p = new URLSearchParams(location.search).get('pagamento');
    if (p === 'sucesso') setNotice({ type: 'ok', text: 'Pagamento recebido! A liberação é automática assim que o Mercado Pago confirmar (normalmente em segundos).' });
    if (p === 'pendente') setNotice({ type: 'info', text: 'Pagamento pendente. Assim que for aprovado, os dias serão somados automaticamente.' });
    if (p === 'falhou') setNotice({ type: 'err', text: 'O pagamento não foi concluído. Você pode tentar novamente.' });
  }, []);

  useEffect(() => {
    if (!user) return;
    const u1 = onSnapshot(query(collection(db, 'profiles'), where('userId', '==', user.uid)), (s) => {
      setAds(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    const u2 = onSnapshot(query(collection(db, 'payments'), where('uid', '==', user.uid), orderBy('at', 'desc'), limit(30)), (s) => {
      setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    return () => { u1(); u2(); };
  }, [user]);

  if (!user) return null;

  const buy = async (planId: PlanId, profileId: string) => {
    setBusy(`buy-${planId}`);
    try {
      const r = await api<{ init_point: string }>('/api/payments/create-preference', { body: { planId, profileId } });
      window.location.href = r.init_point;
    } catch (e: any) {
      setNotice({ type: 'err', text: e.message });
      setBusy(null);
    }
  };

  const toggleOnline = async (ad: any) => {
    setBusy(`online-${ad.id}`);
    try {
      await updateDoc(doc(db, 'profiles', ad.id), { online: ad.online === false, updatedAt: serverTimestamp() });
    } catch {
      setNotice({ type: 'err', text: 'Não foi possível alterar o status agora.' });
    } finally {
      setBusy(null);
    }
  };

  const removeAd = async (ad: any, reason?: string) => {
    setBusy(`del-${ad.id}`);
    try {
      await api('/api/profiles/delete', { body: { profileId: ad.id, reason } });
      setNotice({ type: 'ok', text: 'Anúncio excluído definitivamente.' });
    } catch (e: any) {
      setNotice({ type: 'err', text: e.message });
    } finally {
      setBusy(null);
      setConfirmDelete(null);
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    setBusy('verify');
    try {
      await enviarConfirmacaoEmail(auth.currentUser);
      setNotice({ type: 'ok', text: 'E-mail de confirmação reenviado. Confira também o spam. Depois de confirmar, toque em "Já confirmei".' });
    } catch {
      setNotice({ type: 'err', text: 'Aguarde alguns minutos para reenviar.' });
    } finally {
      setBusy(null);
    }
  };

  // "Já confirmei": relê a conta no Firebase; se confirmou, libera na hora (sem sair e entrar de novo).
  const jaConfirmei = async () => {
    setBusy('check');
    try {
      const ok = await checarEmail();
      if (ok) {
        setNotice({ type: 'ok', text: 'E-mail confirmado! Agora você já pode publicar seu anúncio.' });
      } else {
        setNotice({ type: 'err', text: 'Ainda não aparece confirmado. Abra o e-mail que enviamos, toque no link e volte aqui. Confira também o spam.' });
      }
    } catch {
      setNotice({ type: 'err', text: 'Não consegui verificar agora. Confira sua internet e tente de novo.' });
    } finally {
      setBusy(null);
    }
  };

  const saveName = async () => {
    if (!auth.currentUser) return;
    setBusy('name');
    try {
      await updateProfile(auth.currentUser, { displayName: name.trim().slice(0, 80) });
      await updateDoc(doc(db, 'users', user.uid), { displayName: name.trim().slice(0, 80), updatedAt: serverTimestamp() });
      setNotice({ type: 'ok', text: 'Nome atualizado.' });
    } catch {
      setNotice({ type: 'err', text: 'Não foi possível salvar.' });
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    if (!confirm('Excluir sua conta e TODOS os anúncios de forma definitiva? Esta ação não pode ser desfeita.')) return;
    setBusy('account');
    try {
      await api('/api/account/delete', { body: {} });
      await logout();
      onClose();
    } catch (e: any) {
      setNotice({ type: 'err', text: e.message });
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-musa-black overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-10">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] font-black text-musa-gold">Painel da anunciante</p>
            <h1 className="text-3xl md:text-4xl font-bold font-serif">Olá, {user.displayName || 'Musa'} ✨</h1>
          </div>
          <button onClick={onClose} className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/10 hover:border-musa-gold text-sm font-bold"><X size={16} /> Fechar</button>
        </div>

        {!user.emailVerified && (
          <div className="mb-6 p-4 rounded-2xl border border-orange-500/30 bg-orange-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-orange-200 flex items-center gap-2"><Mail size={16} /> Confirme seu e-mail para publicar e renovar anúncios.</p>
            <div className="flex gap-2">
              <button onClick={jaConfirmei} disabled={busy === 'check'} className="text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full bg-emerald-500 text-black" data-testid="ja-confirmei">{busy === 'check' ? 'Verificando…' : 'Já confirmei'}</button>
              <button onClick={resendVerification} disabled={busy === 'verify'} className="text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full bg-orange-500 text-black">Reenviar e-mail</button>
            </div>
          </div>
        )}
        {notice && (
          <div className={`mb-6 p-4 rounded-2xl border text-sm flex items-start gap-2 ${notice.type === 'ok' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' : notice.type === 'err' ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-sky-500/30 bg-sky-500/10 text-sky-200'}`}>
            {notice.type === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />} <span className="flex-1">{notice.text}</span>
            <button onClick={() => setNotice(null)} aria-label="Fechar aviso"><X size={15} /></button>
          </div>
        )}

        <div className="flex gap-2 mb-8 overflow-x-auto scrollbar-hide">
          {([['anuncio', 'Meu anúncio', Sparkles], ['pagamentos', 'Pagamentos', CreditCard], ['conta', 'Minha conta', User]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${tab === id ? 'bg-musa-gold text-black' : 'bg-white/5 text-gray-300 hover:bg-white/10'}`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        {tab === 'anuncio' && (
          loading ? <div className="py-24 grid place-items-center"><Loader2 className="animate-spin text-musa-gold" size={32} /></div> :
          ads.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-[2rem] p-10 text-center frame-gold">
              <Sparkles className="mx-auto text-musa-gold mb-4" size={40} />
              <h2 className="text-2xl font-bold mb-2">Crie seu anúncio e ganhe {TRIAL_DAYS} dias grátis</h2>
              <p className="text-gray-400 mb-6 max-w-lg mx-auto text-sm">O teste grátis vale uma única vez por pessoa. Depois, escolha um plano para continuar no ar — os dias são somados ao seu prazo.</p>
              <button onClick={onShowCreateAd} className="inline-flex items-center gap-2 px-8 py-4 rounded-full gradient-pink font-black uppercase tracking-widest text-sm"><Plus size={18} /> Criar anúncio</button>
            </motion.div>
          ) : (
            <div className="space-y-8">
              {ads.map((ad) => {
                const planId = normalizePlanId(ad.planId || ad.planType);
                const Icon = PLAN_ICON[planId];
                const exp = toMillis(ad.expiresAt);
                const status: string = ad.status || 'active';
                const isExpired = status === 'expired' || (exp != null && exp <= now && status === 'active');
                const totalDays = planId === 'free' ? TRIAL_DAYS : PLANS[planId].days;
                return (
                  <motion.div key={ad.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid lg:grid-cols-[320px_1fr] gap-6">
                    <div className="glass rounded-[2rem] overflow-hidden">
                      <div className="relative aspect-[4/5]">
                        <img src={ad.image || ad.images?.[0]} alt={ad.name} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent" />
                        <div className="absolute bottom-4 left-4 right-4">
                          <p className="text-2xl font-bold">{ad.name}, {ad.age}</p>
                          <p className="text-xs text-gray-300">{ad.city || ad.location}</p>
                        </div>
                        <StatusBadge status={isExpired ? 'expired' : status} />
                      </div>
                      <div className="p-4 grid grid-cols-2 gap-2">
                        <button onClick={() => onEditProfile(ad)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold"><Edit2 size={14} /> Editar</button>
                        <button onClick={() => onOpenProfile(ad)} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold"><ExternalLink size={14} /> Ver público</button>
                        <button onClick={() => toggleOnline(ad)} disabled={busy === `online-${ad.id}`} className={`col-span-2 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold ${ad.online === false ? 'bg-white/5 text-gray-400' : 'bg-emerald-500/15 text-emerald-300'}`}>
                          <Power size={14} /> {ad.online === false ? 'Offline — clique para ficar online' : 'Online agora — clique para pausar'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="glass rounded-[2rem] p-6 md:p-8">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                          <div className="flex items-center gap-3">
                            <span className={`w-12 h-12 rounded-2xl grid place-items-center ${planId === 'elite_seo' ? 'bg-gold text-black' : 'bg-white/5'}`}><Icon size={22} className={planId === 'elite_seo' ? '' : 'text-musa-gold'} /></span>
                            <div>
                              <p className="text-[10px] uppercase tracking-widest font-black text-gray-500">Plano atual</p>
                              <p className="text-xl font-black">{PLANS[planId].name}{ad.trial ? ' • teste grátis' : ''}</p>
                            </div>
                          </div>
                          <div className="flex gap-4 text-sm">
                            <span className="flex items-center gap-1.5 text-gray-300"><Eye size={15} className="text-musa-gold" /> {ad.stats?.views || 0} visitas</span>
                            <span className="flex items-center gap-1.5 text-gray-300"><MessageCircle size={15} className="text-emerald-400" /> {ad.stats?.contacts || 0} contatos</span>
                          </div>
                        </div>
                        <p className="text-[10px] uppercase tracking-widest font-black text-gray-500 mb-3 flex items-center gap-1.5"><Clock size={12} /> Tempo restante no ar</p>
                        <Countdown expiresAt={exp} totalDays={totalDays} />

                        {status === 'pending_payment' && (
                          <Alert tone="orange">O teste grátis já foi usado por esta pessoa ou aparelho. Escolha um plano abaixo para publicar seu anúncio.</Alert>
                        )}
                        {status === 'suspended' && <Alert tone="red">Anúncio suspenso pela moderação{ad.suspendedReason ? ` (${ad.suspendedReason})` : ''}. Fale com o suporte.</Alert>}
                        {isExpired && (
                          <Alert tone="red">
                            Seu prazo terminou e o anúncio está fora do ar, mas continua guardado com as fotos. Contrate um plano para ele voltar ao ar.
                          </Alert>
                        )}
                        {!isExpired && status === 'active' && exp && exp - now < 3 * 86400000 && (
                          <Alert tone="orange">Faltam menos de 3 dias! Renove agora para não perder sua posição — os dias são somados ao prazo atual.</Alert>
                        )}
                      </div>

                      {status !== 'suspended' && <GrowthPanel ad={ad} now={now} onNotice={setNotice} />}

                      {status !== 'suspended' && (
                        <div className="glass rounded-[2rem] p-6 md:p-8">
                          <h3 className="text-lg font-bold mb-1">{isExpired || status === 'pending_payment' ? 'Escolha um plano para continuar' : 'Turbine seu anúncio'}</h3>
                          <p className="text-xs text-gray-400 mb-5">Pagamento via Pix ou cartão (Mercado Pago). Os dias entram automaticamente após a aprovação.</p>
                          <div className="grid sm:grid-cols-3 gap-3">
                            {PAID_PLANS.map((pid) => {
                              const P = PLANS[pid];
                              const I = PLAN_ICON[pid];
                              return (
                                <button key={pid} onClick={() => buy(pid, ad.id)} disabled={!!busy}
                                  className={`text-left p-5 rounded-2xl border transition-all hover:-translate-y-1 disabled:opacity-60 ${pid === 'elite_seo' ? 'border-musa-gold/60 bg-musa-gold/5' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                                  <I size={20} className="text-musa-gold mb-2" />
                                  <p className="font-black">{P.short}</p>
                                  <p className="text-2xl font-black mt-1">R$ {P.price}<span className="text-xs text-gray-400 font-medium"> / +{P.days} dias</span></p>
                                  <p className="text-[11px] text-musa-gold font-bold mt-2 flex items-center gap-1">{busy === `buy-${pid}` ? <Loader2 size={12} className="animate-spin" /> : null} Contratar</p>
                                </button>
                              );
                            })}
                          </div>
                          {(isExpired || status === 'pending_payment') && (
                            <button onClick={() => setConfirmDelete(ad)} className="mt-5 text-xs text-gray-400 hover:text-red-400 underline">Não quero contratar — excluir meu perfil agora</button>
                          )}
                        </div>
                      )}

                      <button onClick={() => setConfirmDelete(ad)} className="flex items-center gap-2 text-xs text-gray-500 hover:text-red-400"><Trash2 size={14} /> Excluir anúncio</button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )
        )}

        {tab === 'pagamentos' && (
          <div className="glass rounded-[2rem] p-6 md:p-8">
            <h2 className="text-xl font-bold mb-5">Histórico de pagamentos</h2>
            {payments.length === 0 ? <p className="text-sm text-gray-400">Nenhum pagamento ainda.</p> : (
              <div className="divide-y divide-white/5">
                {payments.map((p) => (
                  <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-bold">{PLANS[normalizePlanId(p.planId)].name}</span>
                    <span className="text-gray-400">{toMillis(p.at) ? formatDateTimeBR(toMillis(p.at)!) : '—'}</span>
                    <span>R$ {Number(p.amount || 0).toFixed(2).replace('.', ',')}</span>
                    <span className={`text-xs font-black uppercase ${p.applied && !p.reversed ? 'text-emerald-400' : 'text-gray-400'}`}>{p.reversed ? 'estornado' : p.applied ? `+${p.daysAdded} dias` : p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'conta' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="glass rounded-[2rem] p-6 md:p-8 space-y-4">
              <h2 className="text-xl font-bold">Dados da conta</h2>
              <label className="block space-y-1">
                <span className="text-[10px] uppercase font-black tracking-widest text-gray-500">Nome</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm" />
              </label>
              <p className="text-sm text-gray-400">E-mail: <strong className="text-white">{user.email}</strong> {user.emailVerified ? <span className="text-emerald-400">(confirmado)</span> : <span className="text-orange-400">(não confirmado)</span>}</p>
              {userDoc?.trialUsedAt !== undefined && <p className="text-xs text-gray-500">Teste grátis: {userDoc?.trialUsedAt ? 'já utilizado' : 'não utilizado'}</p>}
              <div className="flex flex-wrap gap-3">
                <button onClick={saveName} disabled={busy === 'name'} className="px-5 py-2.5 rounded-full bg-musa-gold text-black text-xs font-black uppercase tracking-widest">Salvar</button>
                <button onClick={() => user.email && sendPasswordResetEmail(auth, user.email).then(() => setNotice({ type: 'ok', text: 'Link para trocar a senha enviado ao seu e-mail.' }))} className="px-5 py-2.5 rounded-full border border-white/15 text-xs font-bold">Trocar senha</button>
                <button onClick={logout} className="px-5 py-2.5 rounded-full border border-white/15 text-xs font-bold flex items-center gap-1.5"><LogOut size={13} /> Sair</button>
              </div>
            </div>
            <div className="glass rounded-[2rem] p-6 md:p-8 space-y-4">
              <h2 className="text-xl font-bold flex items-center gap-2"><ShieldCheck className="text-musa-gold" /> Privacidade (LGPD)</h2>
              <p className="text-sm text-gray-400">Você pode excluir sua conta a qualquer momento. Todos os anúncios, fotos e vídeos serão apagados definitivamente.</p>
              <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="block text-sm text-musa-gold underline">Falar com o suporte</a>
              <button onClick={deleteAccount} disabled={busy === 'account'} className="px-5 py-2.5 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-black uppercase tracking-widest">Excluir minha conta</button>
            </div>
          </div>
        )}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-[80] grid place-items-center p-4 bg-black/80" onClick={() => setConfirmDelete(null)}>
          <div className="glass rounded-[2rem] p-8 max-w-sm text-center" onClick={(e) => e.stopPropagation()}>
            <Trash2 className="mx-auto text-red-400 mb-3" size={32} />
            <h3 className="text-xl font-bold mb-2">Excluir "{confirmDelete.name}"?</h3>
            <p className="text-sm text-gray-400 mb-6">O anúncio, as fotos e os vídeos serão apagados definitivamente.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setConfirmDelete(null)} className="px-5 py-2.5 rounded-full border border-white/15 text-sm font-bold">Cancelar</button>
              <button onClick={() => removeAd(confirmDelete, 'refused_plan')} disabled={!!busy} className="px-5 py-2.5 rounded-full bg-red-600 text-sm font-black">{busy?.startsWith('del') ? 'Excluindo...' : 'Excluir'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    active: ['No ar', 'bg-emerald-500 text-black'],
    expired: ['Vencido', 'bg-red-600 text-white'],
    pending_payment: ['Aguardando plano', 'bg-orange-500 text-black'],
    suspended: ['Suspenso', 'bg-gray-600 text-white'],
  };
  const [label, cls] = map[status] || map.active;
  return <span className={`absolute top-4 left-4 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${cls}`}>{label}</span>;
}

function Alert({ tone, children }: { tone: 'red' | 'orange'; children: React.ReactNode }) {
  return (
    <div className={`mt-5 p-4 rounded-2xl text-sm flex gap-2 ${tone === 'red' ? 'bg-red-500/10 border border-red-500/30 text-red-200' : 'bg-orange-500/10 border border-orange-500/30 text-orange-200'}`}>
      <AlertTriangle size={17} className="shrink-0 mt-0.5" /> <span>{children}</span>
    </div>
  );
}
