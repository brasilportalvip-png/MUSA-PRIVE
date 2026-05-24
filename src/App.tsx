vou te mandar o cod completo faça as correçoes e me devalva

import ProfileCarousel from './components/ProfileCarousel';

import { useState, useMemo, useEffect } from 'react';

import { motion, AnimatePresence } from 'framer-motion';

import Logo from './components/Logo';

import Header from './components/Header';

import Hero from './components/Hero';

import Sidebar from './components/Sidebar';

import CategoryBar from './components/CategoryBar';

import ProfileCard from './components/ProfileCard';

import Pricing from './components/Pricing';

import Shorts from './components/Shorts';

import AuthModal from './components/AuthModal';

import CreateAdForm from './components/CreateAdForm';

import UserDashboard from './components/UserDashboard';

import { db, auth } from './lib/firebase';

import { useAuth } from './lib/AuthContext';

import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';

import { 

  X, Phone, MessageSquare, Instagram, ShieldCheck, 

  CreditCard, Globe, ArrowRight, Home, Plus, 

  Zap, User, Layout, ArrowUp, Search, HelpCircle,

  ArrowLeft, Video

} from 'lucide-react';

import { SUPPORT_WHATSAPP_LINK, AdPlan, PLAN_PRIORITY } from './constants';



const PrivacyModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {

  if (!isOpen) return null;

  return (

    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">

      <div className="bg-musa-dark w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-3xl border border-white/5 p-8 shadow-2xl relative">

        <button onClick={onClose} className="absolute top-6 right-6 text-gray-500 hover:text-white"><X size={24} /></button>

        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">

          <ShieldCheck className="text-musa-pink" /> Política de Privacidade

        </h2>

        <div className="prose prose-invert text-sm text-gray-400 space-y-4 font-sans">

          <p>A <strong>Musa Privé</strong> valoriza sua privacidade. Esta política descreve como coletamos e usamos seus dados.</p>

          <h3 className="text-white font-bold">1. Coleta de Informações</h3>

          <p>Coletamos informações básicas de perfil quando você cria um anúncio ou interage com a plataforma, como nome, telefone e localização.</p>

          <h3 className="text-white font-bold">2. Uso de Dados</h3>

          <p>Seus dados são usados exclusivamente para a exibição de anúncios na plataforma e para garantir a segurança dos usuários através de verificações.</p>

          <h3 className="text-white font-bold">3. Segurança</h3>

          <p>Utilizamos criptografia industrial e infraestrutura Cloud Run para proteger seus dados contra acessos não autorizados.</p>

          <h3 className="text-white font-bold">4. Links Externos</h3>

          <p>Não nos responsabilizamos pelo conteúdo ou práticas de privacidade de sites terceiros fornecidos nos perfis.</p>

          <p className="pt-4 border-t border-white/5 text-[10px] uppercase font-bold tracking-widest text-musa-pink">Última atualização: Maio de 2026</p>

        </div>

      </div>

    </div>

  );

};



const FEATURED_PROFILES = [

      

];



export default function App() {

const { profile } = useAuth();

const isAdmin = profile?.admin === true;

  const [activeCategory, setActiveCategory] = useState('all');

  const [searchQuery, setSearchQuery] = useState('');

  const [locationFilter, setLocationFilter] = useState('all');

  const [advancedFilters, setAdvancedFilters] = useState<any>(null);

  const [sortBy, setSortBy] = useState<'recent' | 'rated'>('recent');

  const [selectedProfile, setSelectedProfile] = useState<any>(null);

  const [activeImageIndex, setActiveImageIndex] = useState(0);



  useEffect(() => {

    setActiveImageIndex(0);

  }, [selectedProfile]);

  const [showPricing, setShowPricing] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);

  const [showCreateAd, setShowCreateAd] = useState(false);

  const [selectedPlanForAd, setSelectedPlanForAd] = useState<{name: string, price: string, packageId: string} | null>(null);

  const [showUserDashboard, setShowUserDashboard] = useState(false);

  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const [editingProfileData, setEditingProfileData] = useState<any>(null);

  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const [dynamicProfiles, setDynamicProfiles] = useState<any[]>([]);

  

  const API_BASE = useMemo(() => {

    // Standardizing to relative paths as the frontend and backend share the same domain/infrastructure

    return '';

  }, []);



  useEffect(() => {

    console.log(`[App] Musa Privé Client v7 Initialized | API_BASE: ${API_BASE || '(relative)'}`);

    detectLocation();

  }, [API_BASE]);



  const detectLocation = async (forceGps = false) => {

    if (!forceGps) {

      try {

        console.log(`[Geo] Fetching from: ${API_BASE}/api/location`);

        const response = await fetch(`${API_BASE}/api/location`, {

          mode: 'cors',

          credentials: 'include',

          headers: { 'Accept': 'application/json' }

        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();

        if (data.status === 'success' || data.city) {

          const detected = `${data.city}, ${data.region || ''}`;

          console.log("[Geo] IP Location detected:", detected);

          setLocationFilter(detected);

          return;

        }

      } catch (error) {

        console.warn("[Geo] Proxy Geolocation failed:", error);

      }

    }



    if ("geolocation" in navigator) {

      return new Promise<void>((resolve) => {

        navigator.geolocation.getCurrentPosition(async (position) => {

          try {

            const { latitude, longitude } = position.coords;

            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&accept-language=pt-BR`);

            const data = await response.json();

            const city = data.address.city || data.address.town || data.address.village;

            const state = data.address.state;

            if (city) {

              const detected = state ? `${city}, ${state}` : city;

              setLocationFilter(detected);

            }

          } catch (e) { console.warn("GPS Geocoding failed", e); }

          finally { resolve(); }

        }, () => resolve(), { timeout: 10000 });

      });

    }

  };



  const handleResetFilters = () => {

    setActiveCategory('all');

    setSearchQuery('');

    setLocationFilter('all');

    setAdvancedFilters(null);

    setSortBy('recent');

    setShowPricing(false);

    setShowUserDashboard(false);

    setSelectedProfile(null);

    window.scrollTo({ top: 0, behavior: 'smooth' });

  };



  useEffect(() => {

    const q = query(collection(db, 'profiles'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {

      const docs = snapshot.docs.map(doc => ({

        id: doc.id,

        ...doc.data()

      }));

      setDynamicProfiles(docs);

    }, (error) => {

      console.error("Error fetching profiles:", error);

    });

    return unsubscribe;

  }, []);



  const allProfiles = useMemo(() => {

    const combined = [...(dynamicProfiles || []), ...FEATURED_PROFILES].filter(p => p && p.name);

    

    // Sort by plan priority first, then logic

    return [...combined].sort((a, b) => {

      const priorityA = PLAN_PRIORITY[a.planType as AdPlan] || 5;

      const priorityB = PLAN_PRIORITY[b.planType as AdPlan] || 5;

      

      if (priorityA !== priorityB) {

        return priorityA - priorityB;

      }



      if (sortBy === 'rated') {

        return (b.isVip ? 1 : 0) - (a.isVip ? 1 : 0);

      }

      

      // Default to recent

      return 0; // combined is already mostly recent-ish if from DB

    });

  }, [dynamicProfiles, sortBy]);



  const filteredProfiles = useMemo(() => {



    return allProfiles.filter(profile => {

      if (!profile) return false;



      const matchesCategory = 

        activeCategory === 'all' || 

        (activeCategory === 'vip' && (profile.planType === AdPlan.DIAMANTE || profile.planType === AdPlan.DIAMANTE_PLUS)) ||

        (activeCategory === 'verified' && profile.planType === AdPlan.TURBO) ||

        (activeCategory === 'hot' && profile.planType === AdPlan.DIAMANTE_PLUS) ||

        (profile.tags && profile.tags.includes(activeCategory));

      

      const searchTerm = searchQuery.toLowerCase();

      const matchesSearch = 

        (profile.name && profile.name.toLowerCase().includes(searchTerm)) ||

        (profile.tags && profile.tags.some((tag: string) => tag.toLowerCase().includes(searchTerm)));

      

      const matchesLocation = 

        locationFilter === 'all' || 

        (profile.location && profile.location.toLowerCase().includes(locationFilter.toLowerCase()));



      const matchesAdvanced = !advancedFilters || (

        (!advancedFilters.neighborhood || (profile.neighborhood && profile.neighborhood.toLowerCase().includes(advancedFilters.neighborhood.toLowerCase()))) &&

        (!advancedFilters.street || (profile.street && profile.street.toLowerCase().includes(advancedFilters.street.toLowerCase()))) &&

        (!advancedFilters.minAge || (profile.age && profile.age >= parseInt(advancedFilters.minAge))) &&

        (!advancedFilters.maxAge || (profile.age && profile.age <= parseInt(advancedFilters.maxAge))) &&

        (!advancedFilters.minPrice || (profile.price && typeof profile.price === 'string' && parseInt(profile.price.replace(/\D/g, '')) >= parseInt(advancedFilters.minPrice))) &&

        (!advancedFilters.maxPrice || (profile.price && typeof profile.price === 'string' && parseInt(profile.price.replace(/\D/g, '')) <= parseInt(advancedFilters.maxPrice)))

      );



      // Only show online profiles in public list

      const isOnline = profile.online !== false;



      return matchesCategory && matchesSearch && matchesLocation && matchesAdvanced && isOnline;

    });

  }, [allProfiles, activeCategory, searchQuery, locationFilter, advancedFilters]);











const eliteProfiles = filteredProfiles.filter(

  p => p.planType?.toLowerCase() === 'elite_seo'

);



const vipProfiles = filteredProfiles.filter(

  p =>

    p.planType &&

    p.planType.toLowerCase().trim() === 'vip'

);



const turboProfiles = filteredProfiles.filter(

  p => p.planType?.toLowerCase() === 'turbo'

);



const freeProfiles = filteredProfiles.filter(

  p =>

    !p.planType ||

    p.planType?.toLowerCase() === 'free'

);













const currentTab = useMemo(() => {

    if (showUserDashboard) return 'dashboard';

    if (showPricing) return 'pricing';

    if (activeCategory !== 'all' || searchQuery !== '' || locationFilter !== 'all' || advancedFilters) return 'explore';

    return 'home';

  }, [showUserDashboard, showPricing, activeCategory, searchQuery, locationFilter, advancedFilters]);



  const [lastCreatedProfileId, setLastCreatedProfileId] = useState<string | null>(null);



  useEffect(() => {

    const params = new URLSearchParams(window.location.search);

    const paymentStatus = params.get('payment');

    

    if (paymentStatus === 'success' || paymentStatus === 'mock') {

      const planName = params.get('plan');

      const userId = params.get('userId');

      

      if (planName && (userId === auth.currentUser?.uid || paymentStatus === 'success')) {

        handlePlanSelect(planName);

        // Clear params to avoid loop

        const newUrl = window.location.pathname;

        window.history.replaceState({}, document.title, newUrl);

        

        if (paymentStatus === 'mock') {

          alert(`Musa Privé: Pagamento do plano ${planName} processado em modo de teste.`);

        } else {

          alert(`Musa Privé: Parabéns! Seu plano ${planName} foi ativado com sucesso.`);

        }

        setShowUserDashboard(true);

      }

    }

  }, [auth.currentUser, dynamicProfiles]);



  useEffect(() => {

    if (auth.currentUser && selectedPlanForAd) {

      // Se o usuário logou e tinha um plano pendente de contratação

      initiatePayment(selectedPlanForAd, auth.currentUser.uid);

      setSelectedPlanForAd(null);

    }

  }, [auth.currentUser, selectedPlanForAd]);



  const handlePlanChosen = (plan: { name: string, price: string, packageId: string }) => {

    if (auth.currentUser) {

      // Se logado, vai direto para o checkout de compra de créditos/plano

      initiatePayment(plan, auth.currentUser.uid);

      setShowPricing(false);

    } else {

      // Se não logado, guarda a intenção, fecha preços e abre login

      setSelectedPlanForAd(plan);

      setShowPricing(false);

      setShowAuthModal(true);

    }

  };



  const initiatePayment = async (plan: { name: string, price: string, packageId: string }, userId: string) => {

    if (plan.price === "0,00" || !plan.packageId) {

      alert(`Musa Privé: Seu plano free foi ativado com sucesso!`);

      return;

    }



    setIsProcessingPayment(true);

    try {

      console.log(`[Payment] POST ${API_BASE}/api/payments/create-preference`);



      const response = await fetch(`${API_BASE}/api/payments/create-preference`, {

        method: 'POST',

        mode: 'cors',

        credentials: 'include',

        headers: {

          'Content-Type': 'application/json',

          'Accept': 'application/json',

        },

        body: JSON.stringify({

          packageId: plan.packageId,

          userId: userId,

        }),

      });



      console.log(`[Payment] Response: ${response.status} ${response.statusText}`);



      if (!response.ok) {

        const errorData = await response.json().catch(() => ({ error: 'Erro desconhecido' }));

        throw new Error(errorData.error || `Erro no servidor: ${response.status}`);

      }



      const data = await response.json();

      if (data.init_point) {

        // Redireciona para o checkout do Mercado Pago

        window.location.href = data.init_point;

      } else {

        throw new Error("Link de pagamento não recebido do servidor.");

      }

    } catch (error: any) {

      console.error("Payment error:", error);

      alert(`Erro ao iniciar pagamento: ${error.message}`);

      setIsProcessingPayment(false);

    }

  };



  const handlePlanSelect = async (planName: string) => {

    if (!lastCreatedProfileId && dynamicProfiles.length > 0) {

      // If no specific last ID, use the most recent one from this user if possible

      const userAds = dynamicProfiles.filter(p => p.userId === auth.currentUser?.uid);

      if (userAds.length > 0) {

        const mostRecent = userAds[0]; // Already ordered by createdAt desc

        setLastCreatedProfileId(mostRecent.id);

      }

    }



    if (lastCreatedProfileId || (dynamicProfiles.length > 0 && dynamicProfiles.some(p => p.userId === auth.currentUser?.uid))) {

      const targetId = lastCreatedProfileId || dynamicProfiles.find(p => p.userId === auth.currentUser?.uid)?.id;

      

      if (targetId) {

        try {

          const { doc, updateDoc, serverTimestamp } = await import('firebase/firestore');

          const isVip = planName !== AdPlan.FREE;

          const expiryDays = isVip ? 30 : 45;

          const expiryDate = new Date();

          expiryDate.setDate(expiryDate.getDate() + expiryDays);



          await updateDoc(doc(db, 'profiles', targetId), {

            planType: planName,

            isVip: isVip,

            expiresAt: expiryDate,

            updatedAt: serverTimestamp()

          });

          console.log(`Perfil ${targetId} atualizado para o plano ${planName}`);

        } catch (error) {

          console.error("Erro ao atualizar plano no Firestore:", error);

        }

      }

    }



    setShowPricing(false);

    setLastCreatedProfileId(null);

  };



  return (

    <div className="flex bg-musa-black min-h-screen font-sans selection:bg-musa-pink selection:text-white">

      <Sidebar 

        onNavigateHome={handleResetFilters} 

        onShowPricing={() => setShowPricing(true)} 

        onShowCreateAd={() => setShowCreateAd(true)}

        onResetFilters={() => {

          handleResetFilters();

          setTimeout(() => {

            const feed = document.getElementById('profiles-feed');

            if (feed) feed.scrollIntoView({ behavior: 'smooth' });

          }, 100);

        }}

        onOpenDashboard={() => setShowUserDashboard(true)}

        onCategoryChange={setActiveCategory}

        onSortChange={setSortBy}

        onViewShorts={() => {

          if (activeCategory !== 'all' || searchQuery !== '' || locationFilter !== 'all' || showPricing || showUserDashboard) {

            handleResetFilters();

          }

          setTimeout(() => {

            const shortsSection = document.getElementById('shorts-section');

            if (shortsSection) {

              shortsSection.scrollIntoView({ behavior: 'smooth' });

            }

          }, 100);

        }}

        currentTab={currentTab}

      />

      <div className="flex-1 flex flex-col min-h-screen max-w-[1920px] mx-auto w-full relative group/main">

        <Header 

          onShowPricing={() => setShowPricing(true)} 

          onOpenAuth={() => setShowAuthModal(true)} 

          onOpenDashboard={() => setShowUserDashboard(true)}

          onNavigateHome={handleResetFilters}

        />

        <main className="flex-1 overflow-y-auto scroll-smooth">

          {showUserDashboard ? (

            <UserDashboard 

              onClose={() => setShowUserDashboard(false)} 

              onNavigateHome={handleResetFilters}

              onEditProfile={(profile) => {

                setEditingProfileData(profile);

                setShowCreateAd(true);

              }}

              onShowPricing={() => setShowPricing(true)}

              onShowCreateAd={() => setShowCreateAd(true)}

            />

          ) : showPricing ? (

            <Pricing 

              onSelect={handlePlanChosen} 

              onBack={() => setShowPricing(false)} 

            />

          ) : (

            <>

              {activeCategory === 'all' && searchQuery === '' && !advancedFilters ? (

                <>

                  <Hero 

                    onSearch={setSearchQuery} 

                    onLocationChange={setLocationFilter} 

                    onAnuncieAgora={() => setShowPricing(true)}

                    currentLocation={locationFilter}

                    onDetectLocation={detectLocation}

                    onAdvancedSearch={setAdvancedFilters}

                  />

                  <Shorts />

                  <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />

                </>

              ) : (

                <div className="pt-10 px-8">

                  <button 

                    onClick={handleResetFilters}

                    className="flex items-center gap-2 text-musa-pink font-bold uppercase text-[10px] tracking-widest mb-6 hover:opacity-80 transition-all font-sans"

                  >

                    <div className="rotate-180"><ArrowRight size={14} /></div>

                    Voltar para o Início

                  </button>

                  <CategoryBar activeCategory={activeCategory} onCategoryChange={setActiveCategory} />

                </div>

              )}

              

              {/* Main Feed Section */}

              <section id="profiles-feed" className="px-8 py-16 min-h-[600px]">

                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-6">

                  <div>

                    <h2 className="text-3xl font-light tracking-tight mb-2">

                       { (searchQuery || activeCategory !== 'all' || advancedFilters)

                        ? 'Resultados da Busca' 

                        : 'Destaques Exclusivos'}

                    </h2>

                    <div className="flex items-center gap-2">

                      <div className="w-12 h-1 bg-musa-pink rounded-full" />

                      <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Plataforma VIP</span>

                    </div>

                  </div>

                  <div className="flex p-1 bg-musa-zinc/30 backdrop-blur-md rounded-xl border border-white/5">

                    <button 

                      onClick={() => setSortBy('recent')}

                      className={`px-6 py-2 text-[10px] uppercase font-bold rounded-lg transition-all ${

                        sortBy === 'recent' 

                          ? 'bg-musa-pink text-white shadow-lg shadow-musa-pink/20 translate-z-10' 

                          : 'text-gray-500 hover:text-white'

                      }`}

                    >

                      Recentes

                    </button>

                    <button 

                      onClick={() => setSortBy('rated')}

                      className={`px-6 py-2 text-[10px] uppercase font-bold rounded-lg transition-all ${

                        sortBy === 'rated' 

                          ? 'bg-musa-pink text-white shadow-lg shadow-musa-pink/20 translate-z-10' 

                          : 'text-gray-500 hover:text-white'

                      }`}

                    >

                      Mais Votadas

                    </button>

                  </div>

                </div>



                {filteredProfiles.length > 0 ? ( 







<>

  <ProfileCarousel

    title="ELITE SEO"

    profiles={eliteProfiles}

    onSelect={setSelectedProfile}

  />



  <ProfileCarousel

    title="VIP"

    

profiles={vipProfiles}

    onSelect={setSelectedProfile}

  />



  <ProfileCarousel

    title="TURBO"

    profiles={turboProfiles}

    onSelect={setSelectedProfile}

  />



  <ProfileCarousel

    title="FREE"

    profiles={freeProfiles}

    onSelect={setSelectedProfile}

  />

</>

















                  

                   

                ) : (

                  <div className="text-center py-20">

                    <div className="text-gray-600 mb-4 italic">Nenhum resultado encontrado para sua busca.</div>

                    <button 

                      onClick={handleResetFilters}

                      className="text-musa-pink font-bold uppercase text-xs tracking-widest border-b border-musa-pink hover:opacity-80 transition-all font-sans"

                    >

                      Ver Todas as Musas

                    </button>

                  </div>

                )}



                <div className="mt-20 text-center">

                  <button 

                    onClick={handleResetFilters}

                    className="px-10 py-3 rounded-lg border border-musa-pink/20 text-musa-pink text-xs font-bold hover:bg-musa-pink/5 transition-all uppercase tracking-widest font-sans"

                  >

                    Ver Todas as Musas

                  </button>

                </div>

              </section>

            </>

          )}

        </main>



        <footer className="bg-musa-black/80 backdrop-blur-md px-8 py-10 border-t border-white/5 text-gray-500 mt-auto">

          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">

            <div>

              <Logo className="scale-75 origin-left mb-6" />

              <p className="text-xs leading-relaxed max-w-xs mb-6">

                A plataforma de elite para acompanhantes de luxo e modelos VIP. 

                Segurança, discrição e exclusividade em cada encontro.

              </p>

              <div className="flex gap-4">

                <ShieldCheck size={20} className="text-musa-pink" />

                <Globe size={20} className="text-musa-gold" />

                <CreditCard size={20} className="text-white" />

              </div>

            </div>

            

            <div className="grid grid-cols-2 gap-8">

              <div>

                <h4 className="text-white text-[10px] font-bold uppercase tracking-[0.2em] mb-6">Plataforma</h4>

                <ul className="space-y-4 text-xs font-sans">

                  <li><button onClick={handleResetFilters} className="hover:text-musa-pink transition-colors">Início</button></li>

                  <li><button onClick={() => setActiveCategory('vip')} className="hover:text-musa-pink transition-colors">VIP Diamond</button></li>

                  <li><button onClick={() => setShowPricing(true)} className="hover:text-musa-pink transition-colors">Planos</button></li>

                </ul>

              </div>

              <div>

                <h4 className="text-white text-[10px] font-bold uppercase tracking-[0.2em] mb-6">Suporte</h4>

                <ul className="space-y-4 text-xs font-sans">

                  <li><button onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')} className="hover:text-musa-pink transition-colors">Ajuda</button></li>

                  <li><button onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')} className="hover:text-musa-pink transition-colors">Segurança</button></li>

                  <li><button onClick={() => setShowPrivacyModal(true)} className="hover:text-musa-pink transition-colors">Privacidade</button></li>

                  <li><button onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')} className="hover:text-musa-pink transition-colors">Termos</button></li>

                </ul>

              </div>

            </div>



            <div className="text-right">

              <p className="text-[10px] text-gray-700 uppercase tracking-widest mb-4">Keywords SEO</p>

              <div className="flex flex-wrap justify-end gap-x-3 gap-y-1 text-[9px] uppercase font-bold text-gray-800">

                <span>Acompanhante SP</span>

                <span>Modelo VIP</span>

                <span>Escort Luxo</span>

                <span>Musa VIP</span>

                <span>Premium Escort</span>

                <span>Elite Models</span>

              </div>

            </div>

          </div>



          <div className="max-w-7xl mx-auto pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6 text-[10px]">

            <p>&copy; 2026 Musa Privé - Todos os direitos reservados.</p>

            <div className="flex space-x-6 uppercase tracking-wider font-bold font-sans">

              <span className="flex items-center text-green-500/50">

                <div className="w-1.5 h-1.5 rounded-full bg-green-500 mr-2 animate-pulse" /> 

                Sistema Online & Seguro

              </span>

              <span className="flex items-center">

                <div className="w-1.5 h-1.5 rounded-full bg-musa-gold mr-2" /> 

                Pagamentos HG Protegidos

              </span>

            </div>

          </div>

        </footer>

      </div>



      {/* Loading Overlay for Payments */}

      <AnimatePresence>

        {isProcessingPayment && (

          <motion.div 

            initial={{ opacity: 0 }}

            animate={{ opacity: 1 }}

            exit={{ opacity: 0 }}

            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm shadow-[0_0_100px_rgba(255,20,147,0.2)_inset]"

          >

            <div className="text-center relative">

              <div className="absolute inset-0 bg-musa-pink/20 blur-[100px] rounded-full" />

              <div className="relative">

                <div className="w-16 h-16 border-4 border-musa-pink border-t-transparent rounded-full animate-spin mx-auto mb-6 shadow-lg shadow-musa-pink/40" />

                <motion.h3 

                  initial={{ opacity: 0, y: 10 }}

                  animate={{ opacity: 1, y: 0 }}

                  className="text-white font-serif italic text-2xl mb-2"

                >

                  Protegendo sua conexão...

                </motion.h3>

                <p className="text-gray-400 text-sm font-sans uppercase tracking-[0.2em]">Redirecionando para check-out seguro</p>

                <div className="mt-8 flex items-center justify-center gap-4">

                  <ShieldCheck size={16} className="text-musa-gold" />

                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Mercado Pago Verificado</span>

                </div>

              </div>

            </div>

          </motion.div>

        )}

      </AnimatePresence>



      {/* Auth Modal */}

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />



      {/* Privacy Modal */}

      <PrivacyModal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} />



      {/* Create Ad Form */}

      <CreateAdForm 

        isOpen={showCreateAd} 

        onClose={() => {

          setShowCreateAd(false);

          setEditingProfileData(null);

          setSelectedPlanForAd(null);

        }} 

        onComplete={async (data) => {

          console.log("Anúncio Processado:", data);

          setShowCreateAd(false);

          

          if (!editingProfileData && selectedPlanForAd) {

            setLastCreatedProfileId(data.id);

            if (selectedPlanForAd.price === "0,00") {

              alert(`Musa Privé: Seu anúncio foi criado com sucesso no plano Free! Aguarde a revisão de segurança.`);

              setShowUserDashboard(true);

            } else {

              // After form is complete, initiate payment for the chosen plan

              await initiatePayment(selectedPlanForAd, auth.currentUser?.uid || "");

            }

          } else if (editingProfileData) {

            alert("Perfil atualizado com sucesso!");

            setShowUserDashboard(true);

          }

          

          setEditingProfileData(null);

          setSelectedPlanForAd(null);

        }}

        initialData={editingProfileData}

        editId={editingProfileData?.id}

        selectedPlan={selectedPlanForAd?.name}

      />



      {/* Mobile Bottom Navigation */}

      <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-musa-dark/80 backdrop-blur-xl border border-white/10 rounded-full px-6 py-3 flex items-center gap-8 shadow-2xl shadow-black">

        <button 

          onClick={handleResetFilters} 

          className={`transition-colors ${activeCategory === 'all' && !showUserDashboard && !showPricing ? 'text-musa-pink' : 'text-gray-400'}`}

        >

          <Home size={24} />

        </button>

        <button 

          onClick={() => setShowCreateAd(true)} 

          className={`transition-colors ${showPricing ? 'text-musa-pink' : 'text-gray-400'}`}

        >

          <Zap size={24} />

        </button>

        <button 

          onClick={() => setShowPricing(true)} 

          className="bg-musa-pink p-3 rounded-full text-white shadow-lg shadow-musa-pink/40 -translate-y-5 hover:scale-110 active:scale-95 transition-all"

        >

          <Plus size={24} />

        </button>

        <button 

          onClick={() => { setActiveCategory('vip'); setShowUserDashboard(false); setShowPricing(false); }} 

          className={`transition-colors ${activeCategory === 'vip' ? 'text-musa-gold' : 'text-gray-400'}`}

        >

          <ShieldCheck size={24} />

        </button>

        <button 

          onClick={() => setShowUserDashboard(true)} 

          className={`transition-colors ${showUserDashboard ? 'text-white' : 'text-gray-400'}`}

        >

          <User size={24} />

        </button>

{isAdmin && (

  <button

    onClick={() => alert('Painel Admin em construção')}

    className="transition-colors text-musa-gold"

  >

    <ShieldCheck size={24} />

  </button>

)}





      </div>







      {/* Back to Top */}

      <button 

        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}

        className="fixed bottom-24 right-6 z-50 p-3 rounded-full bg-musa-zinc/50 backdrop-blur-md border border-white/10 text-gray-400 hover:text-white hover:bg-musa-zinc transition-all shadow-xl lg:bottom-6"

      >

        <ArrowUp size={20} />

      </button>



      {/* Profile Detail Modal */}

      {selectedProfile && (

        <div 

          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-md"

          onClick={() => setSelectedProfile(null)}

        >

          <div 

            className="relative bg-musa-dark w-full max-w-5xl max-h-full overflow-y-auto rounded-3xl border border-white/5 shadow-2xl flex flex-col md:flex-row"

            onClick={e => e.stopPropagation()}

          >

            <button 

              onClick={() => setSelectedProfile(null)}

              className="absolute top-6 right-6 z-10 p-2 rounded-full bg-black/60 text-white hover:text-musa-pink transition-colors"

            >

              <X size={24} />

            </button>



            {/* Modal Image Section */}

            <div className="w-full md:w-1/2 aspect-[3/4] md:aspect-auto bg-musa-zinc relative">

              <img 

                src={selectedProfile.images && selectedProfile.images.length > 0 

                  ? selectedProfile.images[activeImageIndex] 

                  : (selectedProfile.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedProfile.name || 'Musa')}&background=1A1A1A&color=FF1493&size=512`)} 

                alt={selectedProfile.name} 

                className="w-full h-full object-cover"

                referrerPolicy="no-referrer"

                onError={(e) => {

                  const target = e.target as HTMLImageElement;

                  if (target.src.includes('placehold.co')) return;

                  if (target.src.includes('ui-avatars.com')) {

                    target.src = `https://placehold.co/600x800/1A1A1A/FF1493?text=${encodeURIComponent(selectedProfile.name || 'Erro')}`;

                  } else {

                    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedProfile.name || 'Musa')}&background=1A1A1A&color=FF1493&size=512`;

                  }

                }}

              />

              

              {/* Image Navigation */}

              {selectedProfile.images && selectedProfile.images.length > 1 && (

                <>

                  <div className="absolute inset-x-4 bottom-8 flex gap-2 justify-center">

                    {selectedProfile.images.map((_: any, i: number) => (

                      <button 

                        key={i}

                        onClick={() => setActiveImageIndex(i)}

                        className={`h-1 rounded-full transition-all ${i === activeImageIndex ? 'w-8 bg-musa-pink' : 'w-2 bg-white/20'}`}

                      />

                    ))}

                  </div>

                  <button 

                    onClick={() => setActiveImageIndex(prev => (prev > 0 ? prev - 1 : selectedProfile.images.length - 1))}

                    className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 text-white hover:bg-black/80 transition-all opacity-0 group-hover/main:opacity-100"

                  >

                    <ArrowLeft size={20} />

                  </button>

                  <button 

                    onClick={() => setActiveImageIndex(prev => (prev < selectedProfile.images.length - 1 ? prev + 1 : 0))}

                    className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 text-white hover:bg-black/80 transition-all opacity-0 group-hover/main:opacity-100"

                  >

                    <ArrowRight size={20} />

                  </button>

                </>

              )}

            </div>



            {/* Modal Info Section */}

            <div className="w-full md:w-1/2 p-8 sm:p-12">

              <div className="flex items-center gap-2 mb-4">

                <span className="bg-musa-pink/20 text-musa-pink text-[10px] font-bold px-2 py-1 rounded-sm uppercase tracking-widest flex items-center gap-1">

                  <ShieldCheck size={10} />

                  Verificada

                </span>

                {selectedProfile.isVip && (

                  <span className="bg-musa-gold/20 text-musa-gold text-[10px] font-bold px-2 py-1 rounded-sm uppercase tracking-widest">VIP Diamante Plus</span>

                )}

              </div>

              

              <h2 className="text-4xl sm:text-5xl font-bold font-sans mb-2">{selectedProfile.name}</h2>

              <p className="text-xl text-gray-400 font-light mb-6">{selectedProfile.location} • {selectedProfile.age} anos</p>

              

              <div className="flex flex-wrap gap-2 mb-8">

                {selectedProfile.tags?.map((tag: string, i: number) => (

                  <span key={i} className="bg-white/5 text-gray-300 text-[10px] uppercase font-bold py-1 px-3 rounded-full border border-white/5">

                    {tag}

                  </span>

                ))}

              </div>



              <div className="bg-white/5 rounded-2xl p-6 border border-white/5 mb-8">

                <div className="flex justify-between items-center mb-4">

                  <span className="text-gray-500 uppercase text-xs font-bold tracking-widest">Tarifa</span>

                  <span className="text-3xl font-bold text-white">{selectedProfile.price}/h</span>

                </div>

                <p className="text-sm text-gray-400 leading-relaxed italic">

                  {selectedProfile.description || "Atendimento exclusivo e personalizado para quem busca o melhor do luxo e discrição."}

                </p>

              </div>



              {/* Videos Section */}

              {selectedProfile.videos && selectedProfile.videos.length > 0 && (

                <div className="mb-8">

                  <h4 className="text-[10px] text-musa-pink uppercase font-bold tracking-widest mb-4 flex items-center gap-2">

                    <Video size={14} />

                    Meus Vídeos de Apresentação

                  </h4>

                  <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">

                    {selectedProfile.videos.map((vid: string, i: number) => (

                      <div key={i} className="flex-shrink-0 w-32 aspect-[9/16] rounded-xl overflow-hidden bg-white/5 relative group border border-white/5">

                         <video 

                           src={vid} 

                           className="w-full h-full object-cover" 

                           loop 

                           muted 

                           playsInline

                           controls

                           onMouseOver={(e) => {

                             try {

                               e.currentTarget.play().catch(() => {});

                             } catch (err) {}

                           }}

                           onMouseOut={(e) => {

                             try {

                               e.currentTarget.pause();

                             } catch (err) {}

                           }}

                         />

                         <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-100 group-hover:opacity-0 transition-opacity">

                            <Zap size={24} className="text-musa-pink" />

                         </div>

                      </div>

                    ))}

                  </div>

                </div>

              )}



              <div className="grid grid-cols-2 gap-4 mb-8">

                <a 

                  href={`https://wa.me/${selectedProfile.phone || '5511999999999'}?text=Olá ${selectedProfile.name}, vi seu perfil no Musa Privé.`}

                  target="_blank"

                  rel="noreferrer"

                  className="flex-1 flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white py-4 rounded-xl font-bold transition-all shadow-lg shadow-green-500/20"

                >

                  <MessageSquare size={20} />

                  WhatsApp

                </a>

                <button 

                  onClick={() => {

                    setSelectedProfile(null);

                    setShowPricing(true);

                  }}

                  className="flex-1 flex items-center justify-center gap-2 bg-musa-yellow text-musa-black py-4 rounded-xl font-bold transition-all shadow-lg shadow-musa-yellow/20"

                >

                  <CreditCard size={20} />

                  Ser VIP Diamante

                </button>

              </div>



              <div className="flex items-center justify-center gap-4 text-gray-500">

                <a href={`tel:+${selectedProfile.phone || '5511999999999'}`} className="hover:text-white transition-colors flex items-center gap-1">

                  <Phone size={18} />

                  Ligar

                </a>

                <div className="w-1 h-1 rounded-full bg-gray-800" />

                <button 

                  onClick={() => setSelectedProfile(null)}

                  className="hover:text-white transition-colors flex items-center gap-1"

                >

                  <Home size={18} />

                  Voltar ao Início

                </button>

                <div className="w-1 h-1 rounded-full bg-gray-800" />

                <a 

                  href={selectedProfile.instagram ? `https://instagram.com/${selectedProfile.instagram.replace('@', '')}` : '#'} 

                  target="_blank"

                  rel="noreferrer"

                  className="hover:text-white transition-colors"

                >

                  <Instagram size={24} />

                </a>

              </div>

            </div>

          </div>

        </div>

      )}

    </div>

  );

}