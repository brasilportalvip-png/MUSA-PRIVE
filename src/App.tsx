import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Home, Plus, Crown, User, ArrowUp, ShieldCheck, Lock, CreditCard, MapPin, Heart, CheckCircle2, X } from 'lucide-react';
import Header from './components/Header';
import Hero, { AdvancedFilters } from './components/Hero';
import Sidebar from './components/Sidebar';
import CategoryBar from './components/CategoryBar';
import PlanShowcase from './components/PlanShowcase';
import Pricing from './components/Pricing';
import SpecialTarotPlan, { SpecialOrderReturn } from './components/SpecialTarotPlan';
import Shorts from './components/Shorts';
import AuthModal from './components/AuthModal';
import CreateAdForm from './components/CreateAdForm';
import UserDashboard from './components/UserDashboard';
import AdminDashboard from './components/AdminDashboard';
import ProfileModal from './components/ProfileModal';
import CtaPopup, { CtaMessage } from './components/CtaPopup';
import SeoContent from './components/SeoContent';
import Logo from './components/Logo';
import { PublicProfile } from './components/ProfileCard';
import { db } from './lib/firebase';
import { useAuth } from './lib/AuthContext';
import { api } from './lib/api';
import { serverNow, useServerNow } from './lib/serverTime';
import { DEMO_MODE, PLAN_ORDER, PlanId, isProfilePublic, normalizePlanId, toMillis, SUPPORT_WHATSAPP_LINK, TRIAL_DAYS } from './constants';
import { CITIES, CITY_BY_SLUG, matchCity } from '../shared/cities';
import { InstallAppBanner } from './components/InstallAppButton';
import { demoProfiles } from './lib/demo';
import { servesCity, isAvailableNow, isBoosted, currentCitySlug } from '../shared/tour';
import { distanceToCity } from '../shared/geo';
import { avisoOnline, avisoNovas } from '../shared/avisos';

interface PostSummary { slug: string; title: string; description: string; date: string; image?: string | null }

type Intent = null | 'create' | 'dashboard' | { plan: PlanId } | { special: string };

function readFavorites(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem('mp_favs') || '[]')); } catch { return new Set(); }
}

function priceNumber(p?: string) {
  const n = parseInt(String(p || '').replace(/\D/g, '').slice(0, 6), 10);
  return Number.isFinite(n) ? n : null;
}

export default function App() {
  const { user, isAdmin, checarEmail, loading: authLoading } = useAuth();
  const now = useServerNow();
  const nowMinute = Math.floor(now / 60000);

  const [all, setAll] = useState<PublicProfile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [city, setCity] = useState<string>(() => new URLSearchParams(location.search).get('cidade') || 'all');
  const [detectedCity, setDetectedCity] = useState<{ slug: string; name: string } | null>(null);
  const [advanced, setAdvanced] = useState<AdvancedFilters | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(readFavorites);
  const [onlyFavs, setOnlyFavs] = useState(false);

  const [selected, setSelected] = useState<PublicProfile | null>(null);
  const [view, setView] = useState<'home' | 'pricing'>('home');
  const [showAuth, setShowAuth] = useState<false | 'login' | 'signup'>(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [showDash, setShowDash] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [editFromAdmin, setEditFromAdmin] = useState(false);
  const [intent, setIntent] = useState<Intent>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // ------------------------------------------------------------------ dados
  // Vitrine em cache no servidor (lê o banco 1 vez por minuto para todos os visitantes).
  // Se a rota falhar, cai para a leitura direta do Firestore como antes.
  useEffect(() => {
    let stop: (() => void) | null = null;
    let timer: any = null;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/vitrine', { headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        if (alive) { setAll(Array.isArray(d.profiles) ? d.profiles : []); setLoaded(true); }
      } catch {
        if (!stop && alive) {
          stop = onSnapshot(
            collection(db, 'profiles'),
            (s) => { setAll(s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))); setLoaded(true); },
            () => setLoaded(true),
          );
        }
      }
    };
    load();
    timer = setInterval(() => { if (!stop && document.visibilityState === 'visible') load(); }, 90_000);
    return () => { alive = false; clearInterval(timer); stop?.(); };
  }, []);

  // O anúncio da própria anunciante (mesmo vencido ou aguardando plano)
  const [mine, setMine] = useState<PublicProfile[]>([]);
  useEffect(() => {
    if (!user) { setMine([]); return; }
    return onSnapshot(query(collection(db, 'profiles'), where('userId', '==', user.uid)), (s) => setMine(s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))), () => {});
  }, [user]);

  // Indicação: guarda o código ?ref= para usar quando a nova anunciante publicar
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get('ref');
    if (ref && /^[a-z0-9-]{3,60}$/.test(ref)) { try { localStorage.setItem('mp_ref', ref); } catch { /* ignora */ } }
  }, []);

  // Novidades da Musa (post estratégico diário)
  const [posts, setPosts] = useState<PostSummary[]>([]);
  useEffect(() => {
    fetch('/api/posts?limit=4').then((r) => (r.ok ? r.json() : { posts: [] })).then((d) => setPosts(d.posts || [])).catch(() => {});
  }, []);

  // Perto de mim (GPS do aparelho, só quando o cliente toca no filtro)
  const [coords, setCoords] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (category !== 'perto' || coords) return;
    if (!navigator.geolocation) { notify('Seu aparelho não informa a localização. Mostrando a cidade detectada.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords([pos.coords.latitude, pos.coords.longitude]),
      () => notify('Localização não autorizada. Mostrando primeiro a sua cidade.'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }, [category]);

  // Sugestão de cidade por IP (não filtra sozinho: só oferece o atalho)
  useEffect(() => {
    fetch('/api/location').then((r) => r.json()).then((d) => {
      const c = d?.city ? matchCity(`${d.city}`) : null;
      if (c) setDetectedCity({ slug: c.slug, name: c.name });
    }).catch(() => {});
  }, []);

  useEffect(() => {
    try { localStorage.setItem('mp_favs', JSON.stringify([...favorites])); } catch { /* ignora */ }
  }, [favorites]);

  const publicProfiles = useMemo(() => {
    const t = nowMinute * 60000;
    const list = all.filter((p) => isProfilePublic(p, t));
    if (!list.length && DEMO_MODE && loaded) return demoProfiles();
    return list;
  }, [all, nowMinute, loaded]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return publicProfiles.filter((p) => {
      if (onlyFavs && !favorites.has(p.id)) return false;
      if (city !== 'all') {
        const c = CITY_BY_SLUG[city];
        const pcs = p.citySlug || matchCity(p.location || '')?.slug;
        // Atende na cidade OU está em turnê nela hoje
        if (c && pcs !== c.slug && !servesCity(p as any, c.slug, nowMinute * 60000)) return false;
      }
      const plan = normalizePlanId(p.planId || p.planType);
      if (category === 'elite' && plan !== 'elite_seo') return false;
      if (category === 'vip' && plan !== 'vip') return false;
      if (category === 'verified' && !p.verified) return false;
      if (category === 'videos' && !p.videos?.length) return false;
      if (category === 'new' && (toMillis(p.createdAt) || 0) < serverNow() - 7 * 86400000) return false;
      if (category === 'disponiveis' && !isAvailableNow(p as any, nowMinute * 60000)) return false;
      if (term && ![p.name, p.location, p.neighborhood, p.description, ...(p.tags || []), ...(p.services || [])].some((v) => String(v || '').toLowerCase().includes(term))) return false;
      if (advanced) {
        if (advanced.neighborhood && !String(p.neighborhood || p.location || '').toLowerCase().includes(advanced.neighborhood.toLowerCase())) return false;
        if (advanced.minAge && p.age < Number(advanced.minAge)) return false;
        if (advanced.maxAge && p.age > Number(advanced.maxAge)) return false;
        const pr = priceNumber(p.price);
        if (advanced.minPrice && (pr == null || pr < Number(advanced.minPrice))) return false;
        if (advanced.maxPrice && (pr == null || pr > Number(advanced.maxPrice))) return false;
      }
      return true;
    });
  }, [publicProfiles, search, city, category, advanced, onlyFavs, favorites, nowMinute]);

  const byPlan = useMemo(() => {
    const groups: Record<PlanId, PublicProfile[]> = { elite_seo: [], vip: [], turbo: [], free: [] };
    for (const p of filtered) groups[normalizePlanId(p.planId || p.planType)].push(p);
    // dentro de cada plano: perto de mim (se ligado), disponível agora, destaque por indicação,
    // online e verificadas primeiro, depois mais recentes
    const t = nowMinute * 60000;
    const here: [number, number] | null = category === 'perto' ? coords : null;
    const nearCity = category === 'perto' && !coords ? (city !== 'all' ? city : detectedCity?.slug) : null;
    const dist = (p: PublicProfile) => {
      const slug = currentCitySlug(p as any, t);
      if (here) return distanceToCity(here, slug) ?? 99999;
      if (nearCity) return slug === nearCity ? 0 : 1;
      return 0;
    };
    for (const k of PLAN_ORDER) {
      groups[k].sort((a, b) =>
        dist(a) - dist(b) ||
        Number(isAvailableNow(b as any, t)) - Number(isAvailableNow(a as any, t)) ||
        Number(isBoosted(b as any, t)) - Number(isBoosted(a as any, t)) ||
        Number(b.online !== false) - Number(a.online !== false) ||
        Number(!!b.verified) - Number(!!a.verified) ||
        (toMillis(b.updatedAt) || 0) - (toMillis(a.updatedAt) || 0));
    }
    return groups;
  }, [filtered, category, coords, city, detectedCity, nowMinute]);

  const myProfile = useMemo(() => (user ? mine[0] || all.find((p) => p.userId === user.uid) : undefined), [all, mine, user]);

  // ------------------------------------------------------------------ rotas (URL)
  const openProfile = useCallback((p: PublicProfile, push = true) => {
    setSelected(p);
    if (push) history.pushState({ perfil: p.id }, '', `/perfil/${p.slug ? p.slug + '-' : ''}${p.id}`);
  }, []);
  const closeProfile = useCallback(() => {
    setSelected(null);
    if (location.pathname.startsWith('/perfil/')) history.pushState({}, '', '/' + location.search);
  }, []);

  useEffect(() => {
    const onPop = () => {
      if (!location.pathname.startsWith('/perfil/')) setSelected(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Abre perfil direto pela URL /perfil/<slug>-<id>
  useEffect(() => {
    if (!loaded || selected) return;
    if (location.pathname.startsWith('/perfil/')) {
      const id = location.pathname.split('/').pop()!.split('-').pop();
      const p = all.find((x) => x.id === id);
      if (p) openProfile(p, false);
    }
  }, [loaded, all]);

  useEffect(() => {
    const qs = new URLSearchParams(location.search);
    if (qs.get('planos')) setView('pricing');
    if (qs.get('anunciar')) startCreate();
    if (qs.get('painel')) user ? setShowDash(true) : (setIntent('dashboard'), setShowAuth('login'));
    if (qs.get('admin') && isAdmin) setShowAdmin(true);
  }, [user, isAdmin]);

  // Volta do link de confirmação de e-mail (/?email-confirmado=1): avisa, libera a conta e leva a anunciar.
  useEffect(() => {
    if (authLoading) return; // espera saber se a pessoa já está logada
    const qs = new URLSearchParams(location.search);
    if (!qs.get('email-confirmado')) return;
    qs.delete('email-confirmado');
    history.replaceState(null, '', `${location.pathname}${qs.toString() ? `?${qs}` : ''}${location.hash}`);
    if (user) {
      void checarEmail().then((ok) => {
        notify(ok ? 'E-mail confirmado! Agora você já pode publicar seu anúncio.' : 'Abra o link do e-mail de confirmação para liberar seu anúncio.');
        if (ok) startCreate();
      });
    } else {
      notify('E-mail confirmado! Entre na sua conta para publicar seu anúncio.');
      setIntent('create');
      setShowAuth('login');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  // Executa a intenção pendente depois do login
  useEffect(() => {
    if (!user || !intent) return;
    const i = intent;
    setIntent(null);
    if (i === 'create') startCreate();
    else if (i === 'dashboard') setShowDash(true);
    else if (typeof i === 'object' && 'special' in i) chooseSpecial(i.special);
    else if (typeof i === 'object') choosePlan(i.plan);
  }, [user, intent, myProfile]);

  // ------------------------------------------------------------------ ações
  const notify = (t: string) => { setToast(t); setTimeout(() => setToast(null), 6000); };

  function startCreate() {
    if (!user) { setIntent('create'); setShowAuth('signup'); return; }
    if (myProfile && !isAdmin) { setShowDash(true); notify('Você já tem um anúncio — gerencie e turbine pelo seu painel.'); return; }
    setEditing(null);
    setShowCreate(true);
  }

  async function choosePlan(plan: PlanId) {
    setView('home');
    if (plan === 'free') return startCreate();
    if (!user) { setIntent({ plan }); setShowAuth('signup'); return; }
    if (!myProfile) { notify('Primeiro crie seu anúncio (grátis). Depois é só turbinar com o plano escolhido.'); return startCreate(); }
    setProcessing(true);
    try {
      const r = await api<{ init_point: string }>('/api/payments/create-preference', { body: { planId: plan, profileId: myProfile.id } });
      window.location.href = r.init_point;
    } catch (e: any) {
      setProcessing(false);
      notify(e.message);
    }
  }

  /** Plano Especial (tarot): mesmo processo dos outros planos — conta + Mercado Pago. Não precisa de anúncio. */
  async function chooseSpecial(planId: string) {
    if (!user) { setIntent({ special: planId }); setShowAuth('signup'); return; }
    setProcessing(true);
    try {
      const r = await api<{ orderId: string; init_point: string }>('/api/payments/special-preference', { body: { planId } });
      window.location.href = r.init_point;
    } catch (e: any) {
      setProcessing(false);
      notify(e.message);
    }
  }

  const goHome = () => {
    setView('home'); setCategory('all'); setSearch(''); setAdvanced(null); setOnlyFavs(false);
    setShowDash(false); setShowAdmin(false); closeProfile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const jump = (id: string) => {
    setView('home'); setShowDash(false);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  const toggleFav = (id: string) => setFavorites((f) => { const n = new Set(f); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const cityNow = city !== 'all' ? CITY_BY_SLUG[city] : detectedCity;
  // Avisos sobre musas só entram quando existem musas de verdade na vitrine
  const online = avisoOnline(publicProfiles);
  const novas = avisoNovas(publicProfiles, nowMinute * 60000, cityNow);
  const ctaMessages: CtaMessage[] = useMemo(() => [
    ...(online ? [{ emoji: '🔥', title: online, text: 'Veja quem está disponível e chame no WhatsApp.', action: () => jump('vitrine') }] : []),
    { emoji: '👑', title: `Anuncie grátis por ${TRIAL_DAYS} dias`, text: 'Sem cartão. Seu perfil no ar em minutos.', action: startCreate },
    ...(novas ? [{ emoji: '✨', title: novas, text: 'Perfis recém-publicados.', action: () => { setCategory('new'); jump('vitrine'); } }] : []),
    { emoji: '💎', title: 'Perfis Elite recebem mais contatos', text: 'Topo da vitrine + página no Google.', action: () => setView('pricing') },
    { emoji: '🔒', title: 'Discrição total', text: 'Contato direto, sem intermediários e sem cadastro.', action: () => jump('vitrine') },
  ], [online, novas, user, myProfile]);

  const anyModal = !!(selected || showAuth || showCreate || showDash || showAdmin || processing);
  const totalShown = filtered.length;
  const isFiltered = category !== 'all' || !!search || !!advanced || city !== 'all' || onlyFavs;

  return (
    <div className="flex min-h-screen font-sans selection:bg-musa-gold selection:text-black">
      <Sidebar onNavigateHome={goHome} onShowPricing={() => setView('pricing')} onShowCreateAd={startCreate} onOpenDashboard={() => setShowDash(true)} onJump={jump} currentTab={showDash ? 'dashboard' : view} />

      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <Header
          onShowPricing={() => setView('pricing')}
          onOpenAuth={() => setShowAuth('login')}
          onOpenDashboard={() => setShowDash(true)}
          onOpenAdmin={() => setShowAdmin(true)}
          onNavigateHome={goHome}
          onShowFavorites={() => { setOnlyFavs((v) => !v); jump('vitrine'); }}
          favoritesCount={favorites.size}
        />

        <main className="flex-1">
          {view === 'pricing' ? (
            <Pricing onSelect={choosePlan} onSelectSpecial={chooseSpecial} onBack={() => setView('home')} />
          ) : (
            <>
              <Hero
                onSearch={setSearch}
                onCityChange={(slug) => { setCity(slug); const u = new URL(location.href); slug === 'all' ? u.searchParams.delete('cidade') : u.searchParams.set('cidade', slug); history.replaceState(history.state, '', u); }}
                city={city}
                detectedCity={detectedCity}
                onAnuncieAgora={startCreate}
                onAdvancedSearch={setAdvanced}
                aviso={online}
              />
              <Shorts profiles={publicProfiles} onOpen={openProfile} />
              <CategoryBar activeCategory={category} onCategoryChange={(c) => { setCategory(c); jump('vitrine'); }} />

              <section id="vitrine" className="px-4 md:px-8 py-14 min-h-[500px] scroll-mt-24" aria-label="Vitrine de acompanhantes">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-12">
                  <div>
                    <h2 className="text-3xl md:text-4xl font-bold font-serif">
                      {onlyFavs ? 'Suas favoritas' : category === 'disponiveis' ? <>Disponíveis <span className="gradient-gold">agora</span></> : category === 'perto' ? <>Perto de <span className="gradient-gold">você</span></> : city !== 'all' ? <>Acompanhantes em <span className="gradient-gold">{CITY_BY_SLUG[city]?.name}</span></> : isFiltered ? 'Resultado da busca' : <>Vitrine <span className="gradient-gold">exclusiva</span></>}
                    </h2>
                    <p className="text-sm text-gray-400 mt-2">{totalShown} {totalShown === 1 ? 'perfil disponível' : 'perfis disponíveis'} • ordem: Elite SEO → VIP → Turbo → Novas</p>
                  </div>
                  {isFiltered && (
                    <button onClick={() => { setCategory('all'); setSearch(''); setAdvanced(null); setCity('all'); setOnlyFavs(false); }} className="text-xs font-black uppercase tracking-widest text-musa-gold border-b border-musa-gold">Limpar filtros</button>
                  )}
                </div>

                {!loaded ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                    {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/5] rounded-2xl bg-white/5 animate-pulse" />)}
                  </div>
                ) : totalShown === 0 ? (
                  <div className="text-center py-20 glass rounded-[2rem]">
                    <p className="text-lg text-gray-300 mb-2">Nenhuma musa encontrada com esses filtros.</p>
                    <p className="text-sm text-gray-500 mb-6">Tente outra cidade ou limpe os filtros.</p>
                    <button onClick={startCreate} className="px-7 py-3 rounded-full gradient-pink font-black text-sm uppercase tracking-widest">Seja a primeira a anunciar aqui</button>
                  </div>
                ) : (
                  PLAN_ORDER.map((pid) => (
                    <PlanShowcase key={pid} planId={pid} profiles={byPlan[pid]} favorites={favorites} onToggleFavorite={toggleFav} onOpen={openProfile} onUpgrade={() => (pid === 'free' ? startCreate() : setView('pricing'))} />
                  ))
                )}
              </section>

              {/* Novidades da Musa: post estratégico diário */}
              {posts.length > 0 && (
                <section className="px-4 md:px-8 pb-14" aria-label="Novidades da Musa">
                  <div className="max-w-6xl mx-auto">
                    <div className="flex items-end justify-between gap-4 mb-6">
                      <h2 className="text-3xl font-bold font-serif">Novidades da <span className="gradient-gold">Musa</span></h2>
                      <a href="/novidades" className="text-xs font-black uppercase tracking-widest text-musa-gold border-b border-musa-gold">Ver todas</a>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {posts.map((p) => (
                        <a key={p.slug} href={`/novidades/${p.slug}`} className="group glass rounded-2xl overflow-hidden border border-white/10 hover:border-musa-gold/60 transition-colors">
                          {p.image && <img src={p.image} alt="" loading="lazy" className="w-full aspect-[16/10] object-cover group-hover:scale-105 transition-transform duration-700" />}
                          <div className="p-4">
                            <p className="text-[10px] uppercase tracking-widest text-gray-500 font-black">{p.date.split('-').reverse().join('/')}</p>
                            <p className="font-bold mt-1 leading-snug">{p.title}</p>
                            <p className="text-xs text-gray-400 mt-2 line-clamp-2">{p.description}</p>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Plano Especial: jogo de tarot com profissional (WhatsApp) */}
              <SpecialTarotPlan variant="banner" onBuy={chooseSpecial} onSeePlans={() => { setView('pricing'); window.scrollTo({ top: 0 }); }} />

              {/* Faixa de conversão para anunciantes */}
              <section className="px-4 md:px-8 pb-16">
                <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] frame-gold">
                  <div className="relative grid md:grid-cols-2 items-center bg-musa-dark rounded-[2rem] overflow-hidden">
                    <picture>
                      <source srcSet="/brand/emblema-600.webp" type="image/webp" />
                      <img src="/brand/emblema.jpg" alt="Musa Privé — anuncie como acompanhante de luxo" loading="lazy" className="w-full h-full object-cover" />
                    </picture>
                    <div className="p-8 md:p-12">
                      <p className="text-[10px] uppercase tracking-[0.25em] font-black text-musa-gold mb-3">Para anunciantes</p>
                      <h2 className="text-3xl md:text-4xl font-bold font-serif mb-4">Mais clientes, <span className="gradient-gold">menos esforço</span></h2>
                      <ul className="space-y-2 text-sm text-gray-300 mb-7">
                        <li>✔ {TRIAL_DAYS} dias grátis, sem cartão</li>
                        <li>✔ Mudança de cidade sempre grátis + agenda de turnê</li>
                        <li>✔ Musa IA: seu perfil pronto para o Google</li>
                        <li>✔ Contato direto no seu WhatsApp</li>
                        <li>✔ Página própria indexada no Google e no Bing</li>
                        <li>✔ Planos a partir de R$ 39 — dias somados ao seu prazo</li>
                      </ul>
                      <button onClick={startCreate} className="px-8 py-4 rounded-full bg-gold text-black font-black uppercase tracking-widest text-sm hover:scale-105 transition-transform animate-glow">Criar meu anúncio grátis</button>
                    </div>
                  </div>
                </div>
              </section>

              <SeoContent />
            </>
          )}
        </main>

        <Footer onPricing={() => setView('pricing')} onCreate={startCreate} />
        <SpecialOrderReturn onBuy={chooseSpecial} />
      </div>

      {/* Modais */}
      <AnimatePresence>
        {selected && <ProfileModal key={selected.id} profile={selected} onClose={closeProfile} isFavorite={favorites.has(selected.id)} onToggleFavorite={() => toggleFav(selected.id)} />}
      </AnimatePresence>
      {showAuth && <AuthModal key={showAuth} isOpen initialMode={showAuth} onClose={() => setShowAuth(false)} />}
      <CreateAdForm
        isOpen={showCreate}
        initialData={editing}
        editId={editing?.id}
        onClose={() => { setShowCreate(false); setEditing(null); if (editFromAdmin) { setEditFromAdmin(false); setShowAdmin(true); } }}
        onComplete={(r) => {
          setShowCreate(false); setEditing(null); notify(r.message || 'Anúncio salvo com sucesso!');
          // Edição feita pelo admin volta para o painel admin; a da anunciante, para o painel dela
          if (editFromAdmin) { setEditFromAdmin(false); setShowAdmin(true); } else setShowDash(true);
        }}
      />
      {showDash && user && (
        <UserDashboard
          onClose={() => { setShowDash(false); const u = new URL(location.href); ['painel', 'pagamento'].forEach((k) => u.searchParams.delete(k)); history.replaceState(history.state, '', u); }}
          onEditProfile={(p) => { setEditing(p); setShowCreate(true); }}
          onShowCreateAd={() => { setEditing(null); setShowCreate(true); }}
          onOpenProfile={(p) => openProfile(p)}
        />
      )}
      {showAdmin && isAdmin && <AdminDashboard onClose={() => setShowAdmin(false)} onOpenProfile={(p) => openProfile(p)}
        onEditProfile={(p) => { setEditing(p); setEditFromAdmin(true); setShowAdmin(false); setShowCreate(true); }} />}

      <CtaPopup messages={ctaMessages} paused={anyModal} />
      {!anyModal && <InstallAppBanner />}

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-[120] glass rounded-2xl px-5 py-4 text-sm flex items-center gap-3 shadow-2xl max-w-[92vw]">
            <CheckCircle2 size={18} className="text-musa-gold shrink-0" /> {toast}
            <button onClick={() => setToast(null)} aria-label="Fechar"><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {processing && (
        <div className="fixed inset-0 z-[130] grid place-items-center bg-black/85 backdrop-blur">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-musa-gold border-t-transparent rounded-full animate-spin mx-auto mb-5" />
            <p className="font-serif italic text-2xl">Abrindo pagamento seguro...</p>
            <p className="text-xs text-gray-400 mt-2 uppercase tracking-widest">Mercado Pago • Pix ou cartão</p>
          </div>
        </div>
      )}

      {/* Navegação inferior (celular) */}
      <nav className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 glass rounded-full px-5 py-2.5 flex items-center gap-6 shadow-2xl shadow-black" aria-label="Navegação rápida">
        <button onClick={goHome} aria-label="Início" className={!showDash && view === 'home' ? 'text-musa-gold' : 'text-gray-400'}><Home size={22} /></button>
        <button onClick={() => setView('pricing')} aria-label="Planos" className={view === 'pricing' ? 'text-musa-gold' : 'text-gray-400'}><Crown size={22} /></button>
        <button onClick={startCreate} aria-label="Anunciar" className="gradient-pink p-3.5 rounded-full text-white shadow-lg shadow-musa-red/40 -translate-y-4 active:scale-95"><Plus size={22} /></button>
        <button onClick={() => { setOnlyFavs((v) => !v); jump('vitrine'); }} aria-label="Favoritas" className={onlyFavs ? 'text-musa-pink' : 'text-gray-400'}><Heart size={22} /></button>
        <button onClick={() => (user ? setShowDash(true) : setShowAuth('login'))} aria-label="Minha conta" className={showDash ? 'text-musa-gold' : 'text-gray-400'}><User size={22} /></button>
      </nav>

      <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Voltar ao topo" className="fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-40 p-3 rounded-full glass text-gray-300 hover:text-musa-gold transition-colors">
        <ArrowUp size={18} />
      </button>
    </div>
  );
}

function Footer({ onPricing, onCreate }: { onPricing: () => void; onCreate: () => void }) {
  return (
    <footer className="border-t border-musa-gold/15 bg-black/60 px-4 md:px-8 pt-14 pb-28 lg:pb-10 text-gray-400">
      <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-10 mb-12">
        <div className="col-span-2 md:col-span-1">
          <Logo className="mb-4" />
          <p className="text-xs leading-relaxed mb-4">Plataforma premium de anúncios de acompanhantes de luxo no Brasil. Somente maiores de 18 anos. A Musa Privé não agencia, não intermedeia encontros e não recebe valores das anunciantes além dos planos de divulgação.</p>
          <div className="flex gap-3 text-musa-gold"><ShieldCheck size={18} /><Lock size={18} /><CreditCard size={18} /></div>
        </div>
        <div>
          <h4 className="text-white text-[11px] font-black uppercase tracking-[0.2em] mb-4">Plataforma</h4>
          <ul className="space-y-2.5 text-sm">
            <li><a href="/" className="hover:text-musa-gold">Início</a></li>
            <li><a href="/acompanhantes" className="hover:text-musa-gold">Todas as cidades</a></li>
            <li><button onClick={onPricing} className="hover:text-musa-gold">Planos e preços</button></li>
            <li><button onClick={onCreate} className="hover:text-musa-gold">Anunciar grátis</button></li>
            <li><a href="/como-funciona" className="hover:text-musa-gold">Como funciona</a></li>
            <li><a href="/perguntas-frequentes" className="hover:text-musa-gold">Perguntas frequentes</a></li>
          </ul>
        </div>
        <div>
          <h4 className="text-white text-[11px] font-black uppercase tracking-[0.2em] mb-4">Institucional</h4>
          <ul className="space-y-2.5 text-sm">
            <li><a href="/sobre" className="hover:text-musa-gold">Sobre a Musa Privé</a></li>
            <li><a href="/seguranca" className="hover:text-musa-gold">Segurança</a></li>
            <li><a href="/termos-de-uso" className="hover:text-musa-gold">Termos de Uso</a></li>
            <li><a href="/politica-de-privacidade" className="hover:text-musa-gold">Política de Privacidade</a></li>
            <li><a href="/politica-de-cookies" className="hover:text-musa-gold">Política de Cookies</a></li>
            <li><a href="/aviso-legal" className="hover:text-musa-gold">Aviso legal</a></li>
            <li><a href="/contato" className="hover:text-musa-gold">Contato</a></li>
            <li><a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="hover:text-musa-gold">Suporte (WhatsApp)</a></li>
          </ul>
        </div>
        <div>
          <h4 className="text-white text-[11px] font-black uppercase tracking-[0.2em] mb-4">Cidades</h4>
          <ul className="grid grid-cols-1 gap-2 text-sm">
            {CITIES.slice(0, 10).map((c) => (
              <li key={c.slug}><a href={`/acompanhantes/${c.slug}`} className="hover:text-musa-gold flex items-center gap-1.5"><MapPin size={11} className="text-musa-red" />Acompanhantes {c.name}</a></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto pt-6 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-3 text-[11px]">
        <p>© {new Date().getFullYear()} Musa Privé • musaprive.net • Todos os direitos reservados.</p>
        <p className="flex items-center gap-4">
          <a href="/mapa-do-site" className="hover:text-musa-gold">Mapa do site</a>
          <span className="flex items-center gap-1.5 text-emerald-400/80"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Sistema online e seguro</span>
        </p>
      </div>
    </footer>
  );
}
