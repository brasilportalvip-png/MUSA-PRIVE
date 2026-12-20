import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X, Camera, Video, ArrowRight, ArrowLeft, Trash2, Star, ChevronLeft, ChevronRight, Loader2, CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, User, MapPin, Phone, Calendar } from 'lucide-react';
import { auth } from '../lib/firebase';
import { api, uploadMedia, ApiError } from '../lib/api';
import { TURNSTILE_SITE_KEY, TRIAL_DAYS } from '../constants';
import { CITIES } from '../../shared/cities';
import Turnstile from './Turnstile';
import { MAX_TOUR_STOPS, todayBR } from '../../shared/tour';
import { MAX_IMAGES, MAX_VIDEOS, isMidiaAntigaQuebrada, tipoDoArquivo } from '../../shared/media';
import { prepararFoto, prepararVideo } from '../lib/prepareMedia';

interface TourRow { citySlug: string; from: string; to: string }

const CATEGORIES = [
  { id: 'acompanhantes', name: 'Acompanhante' },
  { id: 'trans', name: 'Trans' },
  { id: 'homens', name: 'Homens' },
  { id: 'duplas', name: 'Duplas' },
  { id: 'massagem', name: 'Massagem' },
];
const SERVICES = ['Jantar', 'Eventos', 'Viagens', 'Pernoite', 'Massagem', 'Local próprio', 'Hotel/Motel', 'Atende casais', 'Fetiches', 'Namoradinha', 'Despedida de solteiro', 'Bilíngue'];

interface MediaItem { key: string; url: string; type: 'image' | 'video'; status: 'uploading' | 'done' | 'error'; progress: number; error?: string }

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: { id: string; trial?: boolean; message?: string; expiresAt?: number }) => void;
  initialData?: any;
  editId?: string;
}

const EMPTY = { name: '', age: '', city: '', location: '', neighborhood: '', phone: '', category: 'acompanhantes', description: '', height: '', weight: '', ethnicity: '', price: '', instagram: '', services: [] as string[] };

export default function CreateAdForm({ isOpen, onClose, onComplete, initialData, editId }: Props) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ ...EMPTY });
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [ageOk, setAgeOk] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [tour, setTour] = useState<TourRow[]>([]);
  const [avisoMidia, setAvisoMidia] = useState<string | null>(null);
  const startedAt = useRef(Date.now());
  const mediaRef = useRef<MediaItem[]>([]);
  mediaRef.current = media;

  useEffect(() => {
    if (!isOpen) return;
    startedAt.current = Date.now();
    setStep(1);
    setError(null);
    if (initialData) {
      const city = CITIES.find((c) => c.slug === initialData.citySlug);
      setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, initialData[k] ?? (EMPTY as any)[k]])),
        age: String(initialData.age || ''),
        city: city?.slug || '',
        location: initialData.location || '',
        services: initialData.services || [],
      });
      // Fotos antigas do Cloudinary não abrem mais (conta bloqueada): saem da lista e liberam as vagas
      const fotos: string[] = initialData.images || (initialData.image ? [initialData.image] : []);
      const vids: string[] = initialData.videos || [];
      const quebradas = [...fotos, ...vids].filter(isMidiaAntigaQuebrada).length;
      setMedia([
        ...fotos.filter((u) => !isMidiaAntigaQuebrada(u)).map((u: string) => ({ key: u, url: u, type: 'image' as const, status: 'done' as const, progress: 100 })),
        ...vids.filter((u) => !isMidiaAntigaQuebrada(u)).map((u: string) => ({ key: u, url: u, type: 'video' as const, status: 'done' as const, progress: 100 })),
      ]);
      setAvisoMidia(quebradas ? `${quebradas === 1 ? '1 foto antiga não abria mais e foi tirada' : `${quebradas} fotos antigas não abriam mais e foram tiradas`}. Envie suas fotos de novo.` : null);
      setTour(Array.isArray(initialData.tour) ? initialData.tour.map((t: any) => ({ citySlug: t.citySlug, from: t.from, to: t.to })) : []);
      setAgeOk(true);
      setTermsOk(true);
    } else {
      setTour([]);
      setForm({ ...EMPTY });
      setMedia([]);
      setAvisoMidia(null);
      setAgeOk(false);
      setTermsOk(false);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const set = (k: keyof typeof EMPTY, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const images = media.filter((m) => m.type === 'image');
  const videos = media.filter((m) => m.type === 'video');
  // Foto com erro não ocupa vaga (pode ser excluída ou trocada)
  const vagas = (tipo: 'image' | 'video', lista: MediaItem[]) => (tipo === 'image' ? MAX_IMAGES : MAX_VIDEOS) - lista.filter((m) => m.type === tipo && m.status !== 'error').length;
  const uploading = media.some((m) => m.status === 'uploading');

  /** Muda a ordem das fotos (a primeira é a capa), sem mexer nos vídeos. */
  const moveImage = (key: string, to: number | 'cover') => {
    setMedia((all) => {
      const imgs = all.filter((x) => x.type === 'image');
      const from = imgs.findIndex((x) => x.key === key);
      if (from < 0) return all;
      const target = to === 'cover' ? 0 : Math.max(0, Math.min(imgs.length - 1, to));
      const [item] = imgs.splice(from, 1);
      imgs.splice(target, 0, item);
      return [...imgs, ...all.filter((x) => x.type !== 'image')];
    });
  };

  const addFiles = async (files: FileList | null, type: 'image' | 'video') => {
    if (!files || !files.length) return;
    const todos = Array.from(files);
    const certos = todos.filter((f) => tipoDoArquivo(f.name, f.type).kind === type);
    const outros = todos.length - certos.length;
    const livres = Math.max(0, vagas(type, mediaRef.current));
    const vao = certos.slice(0, livres);
    const sobra = certos.length - vao.length;
    const avisos: string[] = [];
    if (sobra > 0) avisos.push(`O limite é de ${type === 'image' ? `${MAX_IMAGES} fotos` : `${MAX_VIDEOS} vídeos`}: ${sobra === 1 ? '1 ficou' : `${sobra} ficaram`} de fora. Exclua alguma para trocar.`);
    if (outros > 0) avisos.push(type === 'image' ? `${outros === 1 ? '1 arquivo não é foto' : `${outros} arquivos não são fotos`}: use o botão de vídeo para vídeos.` : `${outros === 1 ? '1 arquivo não é vídeo' : `${outros} arquivos não são vídeos`}: use o botão de fotos para fotos.`);
    setAvisoMidia(avisos.length ? avisos.join(' ') : null);
    const itens = vao.map((file) => ({ file, key: `${Date.now()}-${Math.random()}`, preview: URL.createObjectURL(file) }));
    setMedia((m) => [...m, ...itens.map(({ key, preview }) => ({ key, url: preview, type, status: 'uploading' as const, progress: 2 }))]);
    // Envia 2 de cada vez: rápido sem travar o celular
    const fila = [...itens];
    const trabalhar = async () => {
      for (let it = fila.shift(); it; it = fila.shift()) {
        const { file, key, preview } = it;
        try {
          let f: File = file;
          let tipo: string | undefined;
          if (type === 'image') f = await prepararFoto(file);
          else ({ file: f, contentType: tipo } = prepararVideo(file));
          const url = await uploadMedia(f, type, (p) => setMedia((m) => m.map((x) => (x.key === key ? { ...x, progress: p } : x))), tipo);
          setMedia((m) => m.map((x) => (x.key === key ? { ...x, url, status: 'done', progress: 100 } : x)));
          URL.revokeObjectURL(preview);
        } catch (e: any) {
          setMedia((m) => m.map((x) => (x.key === key ? { ...x, status: 'error', error: e?.message || 'Falha no envio' } : x)));
        }
      }
    };
    await Promise.all([trabalhar(), trabalhar()]);
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (form.name.trim().length < 2) return 'Informe seu nome artístico.';
      const age = Number(form.age);
      if (!age || age < 18) return 'É obrigatório ter 18 anos ou mais.';
      if ((!form.city || form.city === '__outra') && form.location.trim().length < 3) return 'Escolha sua cidade.';
      if (form.phone.replace(/\D/g, '').length < 10) return 'Informe seu WhatsApp com DDD.';
    }
    if (s === 2) {
      if (uploading) return 'Aguarde o envio das mídias terminar.';
      if (!images.some((m) => m.status === 'done')) return 'Envie pelo menos 1 foto.';
    }
    if (s === 3) {
      for (const t of tour) {
        if (!t.citySlug || !t.from || !t.to) return 'Complete a cidade e as datas de cada parada da turnê (ou remova a parada).';
        if (t.to < t.from) return 'Na turnê, a data final não pode ser antes da data inicial.';
      }
    }
    if (s === 4) {
      if (!ageOk || !termsOk) return 'Confirme as declarações para publicar.';
      if (TURNSTILE_SITE_KEY && !turnstileToken) return 'Confirme que você não é um robô.';
    }
    return null;
  };

  const next = () => {
    const err = validateStep(step);
    if (err) return setError(err);
    setError(null);
    setStep((s) => Math.min(4, s + 1));
  };

  const submit = async () => {
    for (const s of [1, 2, 3, 4]) {
      const err = validateStep(s);
      if (err) { setError(err); setStep(s); return; }
    }
    if (!auth.currentUser) return setError('Sua sessão expirou. Entre novamente.');
    setSaving(true);
    setError(null);
    const cityObj = CITIES.find((c) => c.slug === form.city);
    const location = cityObj ? `${cityObj.name}, ${cityObj.uf}` : form.location.trim();
    try {
      const r = await api<{ id: string; trial: boolean; message: string; expiresAt: number }>('/api/profiles/save', {
        body: {
          profileId: editId,
          ...form,
          location,
          age: Number(form.age),
          images: images.filter((m) => m.status === 'done').map((m) => m.url),
          videos: videos.filter((m) => m.status === 'done').map((m) => m.url),
          ageConfirmed: ageOk,
          termsAccepted: termsOk,
          tour: tour.filter((t) => t.citySlug && t.from && t.to),
          ref: (() => { try { return localStorage.getItem('mp_ref') || undefined; } catch { return undefined; } })(),
          formStartedAt: startedAt.current,
          website: honeypot,
          turnstileToken,
        },
      });
      try { localStorage.removeItem('mp_ref'); } catch { /* ignora */ }
      onComplete(r);
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'Não foi possível salvar. Verifique sua conexão.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const STEPS = ['Seus dados', 'Fotos e vídeos', 'Detalhes', 'Publicar'];

  return (
    <div className="fixed inset-0 z-[95] overflow-y-auto flex items-start md:items-center justify-center p-2 md:p-6 bg-black/85 backdrop-blur-md">
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-3xl glass rounded-[2rem] overflow-hidden my-4" role="dialog" aria-modal="true" aria-label={editId ? 'Editar anúncio' : 'Criar anúncio'}>
        <button onClick={onClose} aria-label="Fechar" className="absolute top-5 right-5 z-10 p-2 text-gray-400 hover:text-white"><X size={22} /></button>

        <div className="p-6 md:p-8 border-b border-white/5">
          <p className="text-[10px] uppercase tracking-[0.25em] font-black text-musa-gold">{editId ? 'Editar anúncio' : `Anúncio grátis por ${TRIAL_DAYS} dias`}</p>
          <h2 className="text-2xl md:text-3xl font-bold font-serif mt-1">{STEPS[step - 1]}</h2>
          <div className="flex gap-2 mt-5">
            {STEPS.map((s, i) => (
              <button key={s} onClick={() => i + 1 < step && setStep(i + 1)} className={`h-1.5 flex-1 rounded-full transition-all ${i + 1 <= step ? 'bg-gradient-to-r from-musa-red to-musa-gold' : 'bg-white/10'}`} aria-label={`Etapa ${i + 1}: ${s}`} />
            ))}
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-5 min-h-[340px]">
          <input type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" aria-hidden="true" />

          {step === 1 && (
            <div className="grid md:grid-cols-2 gap-4">
              <F label="Nome artístico" icon={User}><input value={form.name} maxLength={40} onChange={(e) => set('name', e.target.value)} placeholder="Como você quer ser chamada?" className={inp} /></F>
              <F label="Idade" icon={Calendar}><input type="number" min={18} max={80} value={form.age} onChange={(e) => set('age', e.target.value)} placeholder="18+" className={inp} /></F>
              <F label="Cidade" icon={MapPin}>
                <select value={form.city} onChange={(e) => set('city', e.target.value)} className={inp}>
                  <option value="">Selecione...</option>
                  {CITIES.map((c) => <option key={c.slug} value={c.slug}>{c.name} - {c.uf}</option>)}
                  <option value="__outra">Outra cidade</option>
                </select>
              </F>
              {form.city === '__outra' || (!form.city && form.location) ? (
                <F label="Qual cidade?" icon={MapPin}><input value={form.location} maxLength={120} onChange={(e) => set('location', e.target.value)} placeholder="Ex.: Petrópolis, RJ" className={inp} /></F>
              ) : (
                <F label="Bairro" icon={MapPin}><input value={form.neighborhood} maxLength={60} onChange={(e) => set('neighborhood', e.target.value)} placeholder="Ex.: Moema" className={inp} /></F>
              )}
              <F label="WhatsApp com DDD" icon={Phone}><input type="tel" value={form.phone} maxLength={20} onChange={(e) => set('phone', e.target.value)} placeholder="(11) 9 9999-9999" className={inp} /></F>
              <F label="Categoria">
                <select value={form.category} onChange={(e) => set('category', e.target.value)} className={inp}>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </F>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                {avisoMidia && <p role="status" data-testid="aviso-midia" className="mb-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">{avisoMidia}</p>}
                <p className="text-sm text-gray-300 mb-1">Fotos ({images.filter((m) => m.status !== 'error').length}/{MAX_IMAGES}) — a primeira é a capa. Use fotos reais e recentes.</p>
                <p className="text-[11px] text-gray-500 mb-3">Pode escolher várias de uma vez, de qualquer tipo e tamanho: o site arruma sozinho. Toque na ⭐ para escolher a capa, nas setas para mudar a ordem e na lixeira para excluir. A capa aparece na vitrine e no Google: prefira uma foto sem nudez nela.</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {images.map((m, i) => (
                    <Thumb key={m.key} m={m} cover={i === 0} onRemove={() => setMedia((x) => x.filter((y) => y.key !== m.key))}
                      onCover={i > 0 ? () => moveImage(m.key, 'cover') : undefined}
                      onLeft={i > 0 ? () => moveImage(m.key, i - 1) : undefined}
                      onRight={i < images.length - 1 ? () => moveImage(m.key, i + 1) : undefined} />
                  ))}
                  {vagas('image', media) > 0 && (
                    <label className="aspect-[3/4] rounded-2xl border-2 border-dashed border-white/15 hover:border-musa-gold/60 hover:bg-musa-gold/5 cursor-pointer grid place-items-center text-center text-xs text-gray-400 transition-colors">
                      <span><Camera className="mx-auto mb-1 text-musa-gold" /> Adicionar</span>
                      <input type="file" accept="image/*,.heic,.heif" multiple className="hidden" onChange={(e) => { addFiles(e.target.files, 'image'); e.target.value = ''; }} />
                    </label>
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-300 mb-3">Vídeos curtos ({videos.filter((m) => m.status !== 'error').length}/{MAX_VIDEOS}) — aparecem em Musa Shorts. MP4 ou MOV, até 150 MB (cerca de 1 minuto).</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {videos.map((m) => <Thumb key={m.key} m={m} onRemove={() => setMedia((x) => x.filter((y) => y.key !== m.key))} />)}
                  {vagas('video', media) > 0 && (
                    <label className="aspect-[3/4] rounded-2xl border-2 border-dashed border-white/15 hover:border-musa-pink/60 cursor-pointer grid place-items-center text-center text-xs text-gray-400">
                      <span><Video className="mx-auto mb-1 text-musa-pink" /> Adicionar vídeo</span>
                      <input type="file" accept="video/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files, 'video'); e.target.value = ''; }} />
                    </label>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <F label="Sobre você">
                <textarea value={form.description} maxLength={1500} rows={5} onChange={(e) => set('description', e.target.value)} placeholder="Conte seu estilo, como é o atendimento e o que torna o encontro especial. (Links e contatos aqui são removidos.)" className={`${inp} resize-none`} />
                <span className="block text-right text-[10px] text-gray-500">{form.description.length}/1500</span>
              </F>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <F label="Altura"><input value={form.height} maxLength={10} onChange={(e) => set('height', e.target.value)} placeholder="1,68 m" className={inp} /></F>
                <F label="Peso"><input value={form.weight} maxLength={10} onChange={(e) => set('weight', e.target.value)} placeholder="58 kg" className={inp} /></F>
                <F label="Cachê"><input value={form.price} maxLength={40} onChange={(e) => set('price', e.target.value)} placeholder="R$ 300/h" className={inp} /></F>
                <F label="Instagram"><input value={form.instagram} maxLength={40} onChange={(e) => set('instagram', e.target.value)} placeholder="@usuario" className={inp} /></F>
              </div>
              <div>
                <p className="text-[10px] uppercase font-black tracking-widest text-gray-500 mb-2">Atendimento</p>
                <div className="flex flex-wrap gap-2">
                  {SERVICES.map((s) => {
                    const on = form.services.includes(s);
                    return (
                      <button key={s} type="button" onClick={() => set('services', on ? form.services.filter((x) => x !== s) : [...form.services, s])}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${on ? 'bg-musa-gold text-black border-musa-gold' : 'border-white/15 text-gray-300 hover:border-musa-gold/60'}`}>
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-violet-600/10 border border-violet-500/30 space-y-3">
                <div>
                  <p className="text-[10px] uppercase font-black tracking-widest text-violet-300">Agenda de turnê (grátis)</p>
                  <p className="text-xs text-gray-400 mt-1">Vai atender em outra cidade? Informe a cidade e as datas: seu perfil aparece lá nos dias certos. Mudar de cidade na Musa é sempre grátis.</p>
                </div>
                {tour.map((t, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_auto] sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center">
                    <select value={t.citySlug} onChange={(e) => setTour((x) => x.map((y, j) => (j === i ? { ...y, citySlug: e.target.value } : y)))} className={`${inp} col-span-3 sm:col-span-1`} aria-label="Cidade da turnê">
                      <option value="">Cidade...</option>
                      {CITIES.map((c) => <option key={c.slug} value={c.slug}>{c.name} - {c.uf}</option>)}
                    </select>
                    <input type="date" value={t.from} min={todayBR(Date.now())} onChange={(e) => setTour((x) => x.map((y, j) => (j === i ? { ...y, from: e.target.value } : y)))} className={inp} aria-label="Data de chegada" />
                    <input type="date" value={t.to} min={t.from || todayBR(Date.now())} onChange={(e) => setTour((x) => x.map((y, j) => (j === i ? { ...y, to: e.target.value } : y)))} className={inp} aria-label="Data de saída" />
                    <button type="button" onClick={() => setTour((x) => x.filter((_, j) => j !== i))} aria-label="Remover parada" className="p-2 rounded-full bg-black/50 hover:bg-red-600"><Trash2 size={14} /></button>
                  </div>
                ))}
                {tour.length < MAX_TOUR_STOPS && (
                  <button type="button" onClick={() => setTour((x) => [...x, { citySlug: '', from: todayBR(Date.now()), to: todayBR(Date.now()) }])} className="text-xs font-black uppercase tracking-widest text-violet-300 hover:text-white">+ Adicionar cidade da turnê</button>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
                {images[0] && <img src={images[0].url} alt="" className="w-20 h-24 object-cover rounded-xl" />}
                <div>
                  <p className="font-bold text-lg">{form.name || 'Seu nome'}, {form.age}</p>
                  <p className="text-sm text-gray-400">{CITIES.find((c) => c.slug === form.city)?.name || form.location} {form.neighborhood && `• ${form.neighborhood}`}</p>
                  <p className="text-xs text-gray-500 mt-1">{images.filter((m) => m.status === 'done').length} foto(s) • {videos.filter((m) => m.status === 'done').length} vídeo(s)</p>
                </div>
              </div>
              <label className="flex items-start gap-3 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} className="mt-1 w-4 h-4 accent-[#D4AF37]" />
                <span>Declaro, sob as penas da lei, que tenho <strong>18 anos ou mais</strong>, que as fotos são minhas e que anuncio por livre e espontânea vontade.</span>
              </label>
              <label className="flex items-start gap-3 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} className="mt-1 w-4 h-4 accent-[#D4AF37]" />
                <span>Li e aceito os <a href="/termos-de-uso" target="_blank" className="text-musa-gold underline">Termos de Uso</a>. Entendo que o teste grátis vale <strong>{TRIAL_DAYS} dias, uma única vez</strong>, e que ao vencer o anúncio sai do ar até eu contratar um plano.</span>
              </label>
              {TURNSTILE_SITE_KEY && <Turnstile siteKey={TURNSTILE_SITE_KEY} onToken={setTurnstileToken} />}
              <p className="text-[11px] text-gray-500 flex gap-2"><ShieldCheck size={14} className="text-musa-gold shrink-0" /> Anúncios passam por moderação. Conteúdo com menores, exploração, drogas, violência ou pedidos de pagamento antecipado é removido e a conta é banida.</p>
            </div>
          )}

          {error && <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-2"><AlertTriangle size={16} /> {error}</div>}
        </div>

        <div className="p-6 md:p-8 pt-0 flex items-center justify-between gap-3">
          <button onClick={() => (step === 1 ? onClose() : setStep(step - 1))} className="flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-gray-300 hover:text-white">
            <ArrowLeft size={16} /> {step === 1 ? 'Cancelar' : 'Voltar'}
          </button>
          {step < 4 ? (
            <button onClick={next} className="flex items-center gap-2 px-7 py-3.5 rounded-full gradient-pink text-sm font-black uppercase tracking-widest hover:brightness-110">
              Continuar <ArrowRight size={16} />
            </button>
          ) : (
            <button onClick={submit} disabled={saving} className="flex items-center gap-2 px-7 py-3.5 rounded-full bg-gold text-black text-sm font-black uppercase tracking-widest hover:brightness-110 disabled:opacity-60">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {saving ? 'Publicando...' : editId ? 'Salvar alterações' : 'Publicar anúncio'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

const inp = 'w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-gold transition-colors';

function F({ label, icon: Icon, children }: { label: string; icon?: any; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[10px] uppercase font-black tracking-widest text-gray-500 flex items-center gap-1.5">{Icon && <Icon size={12} className="text-musa-gold" />}{label}</span>
      {children}
    </label>
  );
}

function Thumb({ m, cover, onRemove, onCover, onLeft, onRight }: { m: MediaItem; cover?: boolean; onRemove: () => void; onCover?: () => void; onLeft?: () => void; onRight?: () => void }) {
  const small = 'p-1.5 rounded-full bg-black/70 hover:bg-musa-gold hover:text-black';
  return (
    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-black border border-white/10">
      {m.type === 'image' ? <img src={m.url} alt="" className="w-full h-full object-cover" /> : <video src={m.url} className="w-full h-full object-cover" muted />}
      {cover && <span className="absolute top-2 left-2 text-[9px] font-black uppercase bg-musa-gold text-black px-2 py-0.5 rounded-full">Capa</span>}
      {m.status === 'uploading' && (
        <div className="absolute inset-0 bg-black/60 grid place-items-center">
          <div className="text-center"><Loader2 className="animate-spin mx-auto text-musa-gold" /><span className="text-xs font-bold">{m.progress}%</span></div>
        </div>
      )}
      {m.status === 'error' && <div className="absolute inset-0 bg-red-900/70 grid place-items-center p-2 text-center text-[10px] font-bold">{m.error}</div>}
      {m.status === 'done' && <CheckCircle2 size={16} className="absolute bottom-2 left-2 text-emerald-400" />}
      <button type="button" onClick={onRemove} aria-label="Excluir foto" title="Excluir" className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 hover:bg-red-600"><Trash2 size={13} /></button>
      {m.status === 'done' && (onCover || onLeft || onRight) && (
        <div className="absolute bottom-2 right-2 flex gap-1">
          {onLeft && <button type="button" onClick={onLeft} aria-label="Mover para a esquerda" title="Mover para a esquerda" className={small}><ChevronLeft size={13} /></button>}
          {onCover && <button type="button" onClick={onCover} aria-label="Usar como capa" title="Usar como capa" className={small}><Star size={13} /></button>}
          {onRight && <button type="button" onClick={onRight} aria-label="Mover para a direita" title="Mover para a direita" className={small}><ChevronRight size={13} /></button>}
        </div>
      )}
    </div>
  );
}
