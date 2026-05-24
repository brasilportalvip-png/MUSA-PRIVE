import { motion, AnimatePresence } from 'motion/react';
import { Camera, ShieldCheck, Zap, MapPin, Search, Heart, User, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { SUPPORT_WHATSAPP_LINK } from '../constants';

interface HeroProps {
  onSearch: (value: string) => void;
  onLocationChange: (value: string) => void;
  onAnuncieAgora?: () => void;
  currentLocation?: string;
  onDetectLocation?: (force?: boolean) => void;
  onAdvancedSearch?: (filters: any) => void;
}

export default function Hero({ onSearch, onLocationChange, onAnuncieAgora, currentLocation = 'all', onDetectLocation, onAdvancedSearch }: HeroProps) {
  const [searchValue, setSearchValue] = useState("");
  const [isDetecting, setIsDetecting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filters, setFilters] = useState({
    neighborhood: '',
    street: '',
    minAge: '',
    maxAge: '',
    minPrice: '',
    maxPrice: ''
  });

  const handleSearch = () => {
    if (showAdvanced) {
      onAdvancedSearch?.(filters);
    } else {
      onSearch(searchValue);
    }
    const profilesSection = document.getElementById('profiles-feed');
    if (profilesSection) {
      profilesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const clearAdvanced = () => {
    setFilters({
      neighborhood: '',
      street: '',
      minAge: '',
      maxAge: '',
      minPrice: '',
      maxPrice: ''
    });
    onAdvancedSearch?.(null);
  };

  const handleDetectLocation = async () => {
    if (!onDetectLocation) return;
    setIsDetecting(true);
    await onDetectLocation(true); // Force GPS on manual click
    setTimeout(() => setIsDetecting(false), 1000);
  };

  return (
  <>
    <div className="max-w-7xl mx-auto mt-8 mb-10 overflow-hidden rounded-3xl border border-musa-pink/20 shadow-2xl shadow-musa-pink/10">
      <img
        src="https://portalvipbrasil.com.br/wp-content/uploads/2026/05/banner-musa.webp.png"
        alt="Banner Musa Privé"
        className="w-full h-[300px] object-cover"
      />
    </div>

    <section className="relative pt-32 pb-20 overflow-hidden">
      {/* Abstract Background Elements */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-musa-pink/10 rounded-full blur-[120px] -z-10" />
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-musa-gold/5 rounded-full blur-[100px] -z-10" />

      <div className="max-w-7xl mx-auto px-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-musa-pink/10 border border-musa-pink/20 text-musa-pink text-xs font-bold uppercase tracking-widest mb-6"
        >
          <ShieldCheck size={14} />
          <span>Plataforma 100% Verificada</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-5xl md:text-7xl font-sans font-bold leading-none tracking-tight mb-6"
        >
          A <span className="text-musa-pink">Elite</span> dos Encontros <br />
          <span className="text-white italic font-serif">de Luxo no Brasil</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="max-w-2xl mx-auto text-lg text-gray-200 mb-10"
        >
          Onde a beleza encontra o requinte. Descubra acompanhantes exclusivas em um ambiente seguro, discreto e premium.
        </motion.p>

        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="max-w-3xl mx-auto mb-12 relative group"
        >
          <div className="absolute -inset-1 bg-gradient-to-r from-musa-pink to-musa-gold rounded-full blur opacity-30 group-hover:opacity-60 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative flex flex-col md:flex-row items-center bg-musa-dark border border-white/20 rounded-2xl md:rounded-full p-2 h-auto md:h-20 shadow-2xl">
            <div className="flex items-center gap-2 px-6 border-b md:border-b-0 md:border-r border-white/10 h-14 md:h-full w-full md:w-auto relative group/loc">
              <MapPin size={22} className="text-musa-pink shrink-0" />
              <select 
                value={currentLocation}
                onChange={(e) => onLocationChange(e.target.value)}
                className="bg-transparent text-base font-bold text-white focus:outline-none appearance-none cursor-pointer pr-12 w-full"
              >
                <option value="all" className="bg-musa-dark text-white">Todas Cidades</option>
                <option value="São Paulo, SP" className="bg-musa-dark text-white">São Paulo, SP</option>
                <option value="Rio de Janeiro, RJ" className="bg-musa-dark text-white">Rio de Janeiro, RJ</option>
                <option value="Curitiba, PR" className="bg-musa-dark text-white">Curitiba, PR</option>
                <option value="Belo Horizonte, MG" className="bg-musa-dark text-white">Belo Horizonte, MG</option>
                {currentLocation !== 'all' && !['São Paulo, SP', 'Rio de Janeiro, RJ', 'Curitiba, PR', 'Belo Horizonte, MG'].includes(currentLocation) && (
                  <option value={currentLocation} className="bg-musa-dark text-white">{currentLocation}</option>
                )}
              </select>
              <button 
                onClick={handleDetectLocation}
                className={`absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/5 hover:bg-white/10 transition-all text-musa-pink ${isDetecting ? 'animate-spin' : ''}`}
                title="Detectar Localização Automática"
              >
                <Zap size={16} fill={isDetecting ? "currentColor" : "none"} />
              </button>
            </div>
            <div className="flex-1 flex items-center gap-3 px-8 h-14 md:h-full w-full">
              <Search size={22} className="text-musa-gold shrink-0" />
              <input 
                type="text" 
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Busque por nome ou tag..." 
                className="bg-transparent w-full text-base font-bold text-white placeholder:text-gray-500 focus:outline-none"
              />
            </div>
            <button 
              onClick={handleSearch}
              className="w-full md:w-[160px] bg-musa-pink text-white px-8 h-12 md:h-[calc(100%-8px)] rounded-xl md:rounded-full font-bold text-base hover:bg-musa-pink/90 hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-musa-pink/30 flex items-center justify-center gap-2"
            >
              <Search size={18} strokeWidth={3} />
              Buscar
            </button>
          </div>
          
          <button 
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="mt-4 text-xs font-bold uppercase tracking-widest text-musa-pink hover:text-white transition-colors flex items-center justify-center gap-2 mx-auto bg-white/5 px-4 py-2 rounded-full border border-white/5"
          >
            <Zap size={14} className={showAdvanced ? 'fill-musa-pink' : ''} />
            {showAdvanced ? 'Ocultar Busca Avançada' : 'Busca Avançada (Bairro, Preço, Idade)'}
          </button>

          <AnimatePresence>
            {showAdvanced && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-6 p-8 bg-musa-dark border border-white/10 rounded-[2.5rem] shadow-2xl grid grid-cols-1 md:grid-cols-4 gap-6 text-left"
              >
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 ml-2">Localização Detalhada</label>
                  <div className="flex flex-col gap-2">
                    <input 
                      type="text" 
                      placeholder="Qualquer Bairro"
                      value={filters.neighborhood}
                      onChange={(e) => setFilters({...filters, neighborhood: e.target.value})}
                      className="bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-pink transition-colors"
                    />
                    <input 
                      type="text" 
                      placeholder="Qualquer Rua"
                      value={filters.street}
                      onChange={(e) => setFilters({...filters, street: e.target.value})}
                      className="bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-pink transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 ml-2">Faixa de Preço (R$)</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number" 
                      placeholder="Mín"
                      value={filters.minPrice}
                      onChange={(e) => setFilters({...filters, minPrice: e.target.value})}
                      className="w-full bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-pink transition-colors"
                    />
                    <span className="text-gray-500">-</span>
                    <input 
                      type="number" 
                      placeholder="Máx"
                      value={filters.maxPrice}
                      onChange={(e) => setFilters({...filters, maxPrice: e.target.value})}
                      className="w-full bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-pink transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 ml-2">Faixa de Idade</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number" 
                      placeholder="Mín"
                      value={filters.minAge}
                      onChange={(e) => setFilters({...filters, minAge: e.target.value})}
                      className="w-full bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-gold transition-colors"
                    />
                    <span className="text-gray-500">-</span>
                    <input 
                      type="number" 
                      placeholder="Máx"
                      value={filters.maxAge}
                      onChange={(e) => setFilters({...filters, maxAge: e.target.value})}
                      className="w-full bg-musa-black border border-white/5 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-musa-gold transition-colors"
                    />
                  </div>
                </div>

                <div className="md:col-span-1 space-y-2">
                  <label className="text-[10px] uppercase font-black text-gray-500 ml-2">Suporte</label>
                  <button 
                    onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border bg-musa-black border-white/5 text-gray-400 hover:text-white transition-all h-11"
                  >
                    <span className="text-xs font-bold uppercase tracking-widest text-left">Falar com Suporte</span>
                    <MessageSquare size={16} />
                  </button>
                </div>

                <div className="md:col-span-4 flex justify-end gap-3 pt-4">
                  <button 
                    onClick={clearAdvanced}
                    className="px-6 py-2 text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-white transition-colors"
                  >
                    Limpar Filtros
                  </button>
                  <button 
                    onClick={handleSearch}
                    className="gradient-gold text-black px-8 py-2 rounded-full font-black uppercase text-xs tracking-widest shadow-lg shadow-musa-gold/20 hover:scale-105 transition-all"
                  >
                    Filtrar Resultados
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-6"
        >
          <button 
            onClick={() => document.getElementById('profiles-feed')?.scrollIntoView({ behavior: 'smooth' })}
            className="w-full sm:w-auto px-10 py-5 bg-white text-musa-black rounded-full font-bold text-xl hover:shadow-2xl hover:shadow-white/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3 group"
          >
            Ver Modelos
            <Camera size={22} className="group-hover:rotate-12 transition-transform" />
          </button>
          <button 
            onClick={onAnuncieAgora}
            className="w-full sm:w-auto px-10 py-5 border-2 border-musa-gold text-musa-gold rounded-full font-bold text-xl hover:bg-musa-gold hover:text-black hover:shadow-2xl hover:shadow-musa-gold/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            <Zap size={22} fill="currentColor" />
            Anunciar Agora
          </button>
        </motion.div>
      </div>
    </section>
    </>
  );
}
