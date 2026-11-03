import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, MessageCircle, Phone, Instagram, ShieldCheck, ChevronLeft, ChevronRight, Share2, Flag, MapPin, BadgeCheck, Crown, Gem, Zap, Heart, Video } from 'lucide-react';
import { PublicProfile, profileImage } from './ProfileCard';
import { normalizePlanId, PLANS } from '../constants';
import { api, track } from '../lib/api';
import { isAvailableNow, upcomingStops, formatStop } from '../../shared/tour';

const PLAN_ICON = { elite_seo: Crown, vip: Gem, turbo: Zap, free: null } as const;

export default function ProfileModal({ profile, onClose, isFavorite, onToggleFavorite }: {
  profile: PublicProfile;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [reporting, setReporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const images = profile.images?.length ? profile.images : [profileImage(profile)];
  const plan = normalizePlanId(profile.planId || profile.planType);
  const PlanIcon = PLAN_ICON[plan];
  const city = profile.city ? `${profile.city}${profile.uf ? ' - ' + profile.uf : ''}` : profile.location;
  const url = profile.handle ? `${location.origin}/m/${profile.handle}` : `${location.origin}/perfil/${profile.slug ? profile.slug + '-' : ''}${profile.id}`;
  const ai = profile.ai || {};
  const available = isAvailableNow(profile as any, Date.now());
  const stops = upcomingStops(profile as any, Date.now());
  const phone = String(profile.phone || '').replace(/\D/g, '');

  useEffect(() => {
    if (!profile.demo) track(profile.id, 'view');
    const prevTitle = document.title;
    document.title = `${profile.name}, acompanhante em ${city} | Musa Privé`;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIdx((i) => (i + 1) % images.length);
      if (e.key === 'ArrowLeft') setIdx((i) => (i - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      document.title = prevTitle;
    };
  }, [profile.id]);

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${profile.name} — Musa Privé`, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch { /* cancelado */ }
  };

  const waText = encodeURIComponent(`Olá ${profile.name}, vi seu perfil na Musa Privé (musaprive.net) e gostaria de mais informações.`);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-6 bg-black/85 backdrop-blur-md" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Perfil de ${profile.name}`}>
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        className="relative bg-musa-dark w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] border border-musa-gold/20 shadow-2xl flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Fechar" className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/70 text-white hover:text-musa-gold"><X size={22} /></button>

        {/* Galeria */}
        <div className="w-full md:w-1/2 relative bg-black aspect-[4/5] md:aspect-auto md:min-h-[640px] shrink-0">
          <AnimatePresence mode="wait">
            <motion.img key={images[idx]} src={images[idx]} alt={`${profile.name}, acompanhante em ${city} — foto ${idx + 1}`}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}
              referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
          {images.length > 1 && (
            <>
              <button onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)} aria-label="Foto anterior" className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 hover:bg-black/80"><ChevronLeft size={20} /></button>
              <button onClick={() => setIdx((i) => (i + 1) % images.length)} aria-label="Próxima foto" className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 hover:bg-black/80"><ChevronRight size={20} /></button>
              <div className="absolute bottom-4 inset-x-0 flex gap-1.5 justify-center">
                {images.map((_, i) => <button key={i} onClick={() => setIdx(i)} aria-label={`Foto ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-7 bg-musa-gold' : 'w-2 bg-white/40'}`} />)}
              </div>
            </>
          )}
        </div>

        {/* Informações */}
        <div className="w-full md:w-1/2 p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {PlanIcon && <span className="inline-flex items-center gap-1 bg-musa-gold/15 text-musa-gold text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest"><PlanIcon size={11} /> {PLANS[plan].short}</span>}
            {profile.verified && <span className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-400 text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest"><BadgeCheck size={11} /> Verificada</span>}
            {available
              ? <span className="inline-flex items-center gap-1.5 bg-emerald-400 text-black text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest"><span className="w-1.5 h-1.5 rounded-full bg-black animate-pulse" /> Disponível agora</span>
              : profile.online !== false && <span className="inline-flex items-center gap-1.5 text-emerald-400 text-[10px] font-black uppercase tracking-widest"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Online</span>}
          </div>

          <h2 className="text-4xl sm:text-5xl font-bold font-serif mb-2">{profile.name}</h2>
          <p className="text-gray-300 flex items-center gap-1.5 mb-6"><MapPin size={15} className="text-musa-red" /> {profile.neighborhood ? `${profile.neighborhood}, ` : ''}{city} • {profile.age} anos</p>

          <div className="grid grid-cols-3 gap-2 mb-6 text-center">
            {[['Altura', profile.height], ['Peso', profile.weight], ['Cachê', profile.price]].map(([k, v]) => (
              <div key={k as string} className="bg-white/5 rounded-xl py-3 border border-white/5">
                <p className="text-[9px] uppercase tracking-widest text-gray-500 font-black">{k}</p>
                <p className="text-sm font-bold mt-0.5">{(v as string) || '—'}</p>
              </div>
            ))}
          </div>

          {ai.headline && <p className="font-serif italic text-xl text-musa-gold mb-3">{ai.headline}</p>}
          {Array.isArray(ai.pitch) && ai.pitch.map((t: string, i: number) => <p key={i} className="text-sm text-gray-200 leading-relaxed mb-3">{t}</p>)}
          {Array.isArray(ai.highlights) && ai.highlights.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-5">
              {ai.highlights.map((h: string) => <li key={h} className="text-[11px] font-bold px-3 py-1 rounded-full bg-musa-gold/10 text-musa-gold border border-musa-gold/30">✦ {h}</li>)}
            </ul>
          )}
          {profile.description && <p className="text-sm text-gray-300 leading-relaxed mb-6 whitespace-pre-line">{profile.description}</p>}

          {stops.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-violet-600/10 border border-violet-500/30">
              <p className="text-[10px] text-violet-300 uppercase font-black tracking-widest mb-2 flex items-center gap-2"><MapPin size={13} /> Agenda de turnê</p>
              <ul className="space-y-1 text-sm text-gray-200">{stops.map((s) => <li key={s.citySlug + s.from}>{formatStop(s)}</li>)}</ul>
            </div>
          )}

          {!!(profile.services?.length || profile.tags?.length) && (
            <div className="flex flex-wrap gap-2 mb-6">
              {[...(profile.services || []), ...(profile.tags || [])].slice(0, 16).map((t) => (
                <span key={t} className="bg-white/5 text-gray-200 text-[10px] uppercase font-bold py-1 px-3 rounded-full border border-white/10">{t}</span>
              ))}
            </div>
          )}

          {!!profile.videos?.length && (
            <div className="mb-6">
              <p className="text-[10px] text-musa-gold uppercase font-black tracking-widest mb-3 flex items-center gap-2"><Video size={13} /> Vídeos</p>
              <div className="flex gap-3 overflow-x-auto scrollbar-hide">
                {profile.videos.map((v) => <video key={v} src={v} controls playsInline preload="metadata" className="w-32 aspect-[9/16] rounded-xl bg-black object-cover shrink-0" />)}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <a href={phone ? `https://wa.me/${phone}?text=${waText}` : '#'} target="_blank" rel="noopener noreferrer nofollow"
              onClick={() => !profile.demo && track(profile.id, 'contact')}
              className="flex items-center justify-center gap-2 bg-[#25D366] hover:brightness-110 text-black py-4 rounded-2xl font-black transition-all shadow-lg shadow-emerald-500/20 active:scale-95">
              <MessageCircle size={20} /> Chamar no WhatsApp
            </a>
            <a href={phone ? `tel:+${phone}` : '#'} onClick={() => !profile.demo && track(profile.id, 'contact')}
              className="flex items-center justify-center gap-2 bg-white/5 border border-white/10 hover:border-musa-gold py-4 rounded-2xl font-bold transition-all">
              <Phone size={18} /> Ligar
            </a>
          </div>

          <div className="flex items-center justify-between text-gray-400 text-xs border-t border-white/5 pt-5">
            <div className="flex items-center gap-4">
              <button onClick={onToggleFavorite} className={`flex items-center gap-1.5 hover:text-white ${isFavorite ? 'text-musa-pink' : ''}`}><Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} /> {isFavorite ? 'Favorita' : 'Favoritar'}</button>
              <button onClick={share} className="flex items-center gap-1.5 hover:text-white"><Share2 size={15} /> {copied ? 'Link copiado!' : 'Compartilhar'}</button>
              {profile.instagram && <a href={`https://instagram.com/${profile.instagram}`} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-white" aria-label="Instagram"><Instagram size={16} /></a>}
            </div>
            <button onClick={() => setReporting(true)} className="flex items-center gap-1.5 hover:text-red-400"><Flag size={14} /> Denunciar</button>
          </div>

          {Array.isArray(ai.faq) && ai.faq.length > 0 && (
            <div className="mt-5 space-y-2">
              <p className="text-[10px] text-musa-gold uppercase font-black tracking-widest">Perguntas frequentes</p>
              {ai.faq.map((f: { q: string; a: string }) => (
                <details key={f.q} className="rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm">
                  <summary className="cursor-pointer font-bold">{f.q}</summary>
                  <p className="text-gray-300 mt-1.5">{f.a}</p>
                </details>
              ))}
            </div>
          )}

          <p className="mt-5 text-[11px] text-gray-500 flex gap-2 leading-relaxed">
            <ShieldCheck size={14} className="text-musa-gold shrink-0 mt-0.5" />
            Dica de segurança: nunca faça pagamentos antecipados (Pix "de reserva"). A Musa Privé não intermedeia encontros nem valores.
          </p>

          {reporting && <ReportForm profileId={profile.id} onDone={() => setReporting(false)} />}
        </div>
      </motion.div>
    </div>
  );
}

function ReportForm({ profileId, onDone }: { profileId: string; onDone: () => void }) {
  const [reason, setReason] = useState('fake');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle');
  const [startedAt] = useState(Date.now());
  const send = async () => {
    setState('sending');
    try {
      await api('/api/report', { body: { profileId, reason, details, formStartedAt: startedAt }, auth: false });
      setState('ok');
      setTimeout(onDone, 1800);
    } catch {
      setState('err');
    }
  };
  return (
    <div className="mt-5 p-5 rounded-2xl border border-red-500/30 bg-red-500/5 space-y-3">
      <p className="text-sm font-bold">Denunciar este anúncio</p>
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm">
        <option value="fake">Perfil falso / fotos de outra pessoa</option>
        <option value="golpe">Golpe / pedido de pagamento antecipado</option>
        <option value="menor">Suspeita de menor de idade</option>
        <option value="trafico">Suspeita de exploração ou tráfico</option>
        <option value="ofensivo">Conteúdo ofensivo</option>
        <option value="outro">Outro motivo</option>
      </select>
      <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} placeholder="Detalhes (opcional)" className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm" />
      <div className="flex gap-2 justify-end">
        <button onClick={onDone} className="px-4 py-2 text-xs text-gray-400">Cancelar</button>
        <button onClick={send} disabled={state === 'sending' || state === 'ok'} className="px-5 py-2 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-widest disabled:opacity-60">
          {state === 'ok' ? 'Recebido. Obrigado!' : state === 'sending' ? 'Enviando...' : 'Enviar denúncia'}
        </button>
      </div>
      {state === 'err' && <p className="text-xs text-red-400">Não foi possível enviar agora. Tente novamente.</p>}
      <p className="text-[10px] text-gray-500">Em caso de exploração de menores, denuncie também ao Disque 100 ou em new.safernet.org.br.</p>
    </div>
  );
}
