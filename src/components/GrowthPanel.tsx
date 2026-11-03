import { useState } from 'react';
import { Zap, Sparkles, Share2, Copy, Loader2, Gift, Send, MessageCircle, Twitter, RefreshCw, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { toMillis, formatDateTimeBR } from '../constants';
import { AVAILABLE_HOURS, isAvailableNow, isBoosted, upcomingStops, formatStop } from '../../shared/tour';

interface Kit { shortUrl: string; profileUrl: string; referralUrl: string; texts: string[]; tourText: string | null; hashtags: string[] }

/**
 * Painel de crescimento da anunciante:
 * Disponível agora • Musa IA (SEO do perfil) • Kit de divulgação • Indicação.
 */
export default function GrowthPanel({ ad, now, onNotice }: { ad: any; now: number; onNotice: (n: { type: 'ok' | 'err' | 'info'; text: string }) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [kit, setKit] = useState<Kit | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const active = ad.status === 'active';
  const available = isAvailableNow(ad, now);
  const availableUntil = toMillis(ad.availableUntil);
  const boosted = isBoosted(ad, now);
  const ai = ad.ai || null;
  const stops = upcomingStops(ad, now);

  const setAvailable = async (hours: number) => {
    setBusy(`av-${hours}`);
    try {
      await api('/api/profiles/availability', { body: { profileId: ad.id, hours } });
      onNotice({ type: 'ok', text: hours ? `Pronto! Você aparece como "Disponível agora" pelas próximas ${hours} horas.` : 'Selo "Disponível agora" desligado.' });
    } catch (e: any) {
      onNotice({ type: 'err', text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const refreshAi = async () => {
    setBusy('ai');
    try {
      const r = await api<{ ok: boolean; source?: string; error?: string }>('/api/profiles/ai-refresh', { body: { profileId: ad.id } });
      onNotice(r.source === 'ia'
        ? { type: 'ok', text: 'A Musa IA reescreveu o SEO do seu perfil. Já está no ar e foi enviado ao Google e ao Bing.' }
        : { type: 'info', text: 'Atualizamos seu perfil com o texto-modelo. A IA tenta de novo automaticamente na rotina diária.' });
    } catch (e: any) {
      onNotice({ type: 'err', text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const openKit = async () => {
    setBusy('kit');
    try {
      setKit(await api<Kit>(`/api/profiles/kit?profileId=${encodeURIComponent(ad.id)}`));
    } catch (e: any) {
      onNotice({ type: 'err', text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch { /* ignora */ }
  };

  const shareLinks = (text: string, url: string) => [
    { label: 'X', icon: Twitter, href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}` },
    { label: 'Telegram', icon: Send, href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text.replace(url, '').trim())}` },
    { label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${encodeURIComponent(text)}` },
  ];

  return (
    <div className="glass rounded-[2rem] p-6 md:p-8 space-y-7">
      {/* Disponível agora */}
      <section>
        <h3 className="text-lg font-bold flex items-center gap-2"><Zap size={18} className="text-emerald-400" /> Disponível agora</h3>
        <p className="text-xs text-gray-400 mt-1 mb-4">Ligue quando estiver atendendo: você aparece primeiro na vitrine e no filtro "Disponível agora". Desliga sozinho no fim do horário.</p>
        {available && availableUntil && <p className="text-sm text-emerald-300 mb-3 font-bold">Ligado até {formatDateTimeBR(availableUntil)}</p>}
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_HOURS.map((h) => (
            <button key={h} onClick={() => setAvailable(h)} disabled={!active || !!busy}
              className="px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50">
              {busy === `av-${h}` ? <Loader2 size={12} className="inline animate-spin" /> : null} {h} horas
            </button>
          ))}
          {available && <button onClick={() => setAvailable(0)} disabled={!!busy} className="px-4 py-2 rounded-full text-xs font-bold border border-white/15 text-gray-300">Desligar</button>}
        </div>
        {!active && <p className="text-[11px] text-gray-500 mt-2">Disponível somente com o anúncio no ar.</p>}
      </section>

      {/* Musa IA */}
      <section className="border-t border-white/5 pt-6">
        <h3 className="text-lg font-bold flex items-center gap-2"><Sparkles size={18} className="text-musa-gold" /> Musa IA: seu perfil pronto para o Google</h3>
        <p className="text-xs text-gray-400 mt-1 mb-4">A inteligência artificial escreve o título, a descrição, a apresentação e as perguntas frequentes do seu perfil, com as palavras que os clientes buscam na sua cidade. Sempre que você edita o anúncio, ela atualiza sozinha.</p>
        {ai ? (
          <div className="p-4 rounded-2xl bg-black/40 border border-musa-gold/20 space-y-2">
            <p className="text-[10px] uppercase tracking-widest font-black text-gray-500">Como aparece no Google</p>
            <p className="text-sky-300 font-bold leading-snug">{ai.seoTitle}</p>
            <p className="text-xs text-gray-300">{ai.seoDescription}</p>
            {ai.headline && <p className="font-serif italic text-musa-gold pt-2">{ai.headline}</p>}
            <p className="text-[10px] text-gray-500">{ai.source === 'ia' ? 'Escrito pela Musa IA' : 'Texto-modelo (a IA tenta de novo na rotina diária)'}{toMillis(ai.generatedAt) ? ` • ${formatDateTimeBR(toMillis(ai.generatedAt)!)}` : ''}</p>
          </div>
        ) : <p className="text-sm text-gray-400">Seu SEO está sendo preparado. Volte em alguns minutos.</p>}
        <button onClick={refreshAi} disabled={!!busy} className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest border border-musa-gold/40 text-musa-gold hover:bg-musa-gold/10 disabled:opacity-50">
          {busy === 'ai' ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Gerar de novo
        </button>
        <span className="text-[10px] text-gray-500 ml-2">até 3 vezes por dia</span>
      </section>

      {/* Turnê */}
      {stops.length > 0 && (
        <section className="border-t border-white/5 pt-6">
          <h3 className="text-lg font-bold flex items-center gap-2"><MapPin size={18} className="text-violet-400" /> Sua agenda de turnê</h3>
          <ul className="mt-2 text-sm text-gray-300 space-y-1">{stops.map((s) => <li key={s.citySlug + s.from}>{formatStop(s)}</li>)}</ul>
          <p className="text-[11px] text-gray-500 mt-2">Para mudar, toque em "Editar". Mudança de cidade é sempre grátis.</p>
        </section>
      )}

      {/* Kit de divulgação + indicação */}
      <section className="border-t border-white/5 pt-6">
        <h3 className="text-lg font-bold flex items-center gap-2"><Share2 size={18} className="text-musa-pink" /> Kit de divulgação</h3>
        <p className="text-xs text-gray-400 mt-1 mb-4">Poste seu link nas suas redes (X, Telegram, bio). Cada clique traz cliente direto para o seu perfil.</p>
        {boosted && <p className="text-sm text-musa-gold font-bold mb-3 flex items-center gap-2"><Gift size={15} /> Destaque de indicação ativo até {formatDateTimeBR(toMillis(ad.boostUntil)!)}</p>}
        {!kit ? (
          <button onClick={openKit} disabled={!!busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full gradient-pink text-xs font-black uppercase tracking-widest disabled:opacity-50">
            {busy === 'kit' ? <Loader2 size={13} className="animate-spin" /> : <Share2 size={13} />} Abrir meu kit
          </button>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-sm">{kit.shortUrl}</code>
              <button onClick={() => copy(kit.shortUrl, 'link')} className="px-3 py-2 rounded-xl bg-white/5 text-xs font-bold flex items-center gap-1.5"><Copy size={13} /> {copied === 'link' ? 'Copiado!' : 'Copiar link'}</button>
            </div>
            {[...kit.texts, ...(kit.tourText ? [kit.tourText] : [])].map((t, i) => (
              <div key={i} className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-sm text-gray-200">{t} <span className="text-gray-500">{kit.hashtags.slice(0, 4).join(' ')}</span></p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button onClick={() => copy(`${t} ${kit.hashtags.slice(0, 4).join(' ')}`, `t${i}`)} className="px-3 py-1.5 rounded-full bg-white/5 text-[11px] font-bold flex items-center gap-1"><Copy size={12} /> {copied === `t${i}` ? 'Copiado!' : 'Copiar'}</button>
                  {shareLinks(`${t} ${kit.hashtags.slice(0, 4).join(' ')}`, kit.shortUrl).map((l) => (
                    <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-full bg-white/5 text-[11px] font-bold flex items-center gap-1 hover:text-musa-gold"><l.icon size={12} /> {l.label}</a>
                  ))}
                </div>
              </div>
            ))}
            <div className="p-4 rounded-2xl bg-musa-gold/5 border border-musa-gold/30">
              <p className="text-sm font-bold flex items-center gap-2"><Gift size={15} className="text-musa-gold" /> Indique e ganhe destaque</p>
              <p className="text-xs text-gray-400 mt-1">Envie seu link de indicação para outra acompanhante. Quando o anúncio dela for verificado pela moderação, você ganha 3 dias de destaque no topo do seu plano.</p>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <code className="px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs break-all">{kit.referralUrl}</code>
                <button onClick={() => copy(kit.referralUrl, 'ref')} className="px-3 py-2 rounded-xl bg-white/5 text-xs font-bold flex items-center gap-1.5"><Copy size={13} /> {copied === 'ref' ? 'Copiado!' : 'Copiar'}</button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
