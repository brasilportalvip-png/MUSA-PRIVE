import AdminDashboard from './AdminDashboard';
import React, { useState, useEffect } from 'react';
import { 
  User, Settings, CreditCard, Layout, Plus, Edit2, Trash2, 
  Eye, MessageSquare, ChevronRight, LogOut, Shield, Zap,
  AlertCircle, Loader2, ArrowLeft, HelpCircle, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot, doc, deleteDoc, updateDoc, getDocs, serverTimestamp } from 'firebase/firestore';
import { SUPPORT_WHATSAPP_LINK } from '../constants';

interface UserDashboardProps {
  onClose: () => void;
  onNavigateHome: () => void;
  onEditProfile: (profile: any) => void;
  onShowPricing: () => void;
  onShowCreateAd: () => void;
}

export default function UserDashboard({ onClose, onNavigateHome, onEditProfile, onShowPricing, onShowCreateAd }: UserDashboardProps) {
  const { user, profile, logout } = useAuth();
const [showAdmin, setShowAdmin] = useState(false);

const isAdmin = profile?.admin === true;



  const [activeTab, setActiveTab] = useState<'ads' | 'plans' | 'account'>('ads');
  const [myProfiles, setMyProfiles] = useState<any[]>([]);
  const [profileToDelete, setProfileToDelete] = useState<{id: string, name: string} | null>(null);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    displayName: user?.displayName || '',
  });

  
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    try {
      setLoading(true);
      const { updateProfile } = await import('../lib/firebase');
      await updateProfile(user, { displayName: formData.displayName });
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: formData.displayName,
        updatedAt: serverTimestamp()
      });
      alert("Informações da conta atualizadas com sucesso!");
    } catch (error: any) {
      console.error("Error updating account:", error);
      alert("Erro ao atualizar conta: " + (error.message || "Erro desconhecido"));
    } finally {
      setLoading(false);
    }
  };




const handleDeleteProfile = async (profileId: string, profileName: string) => {

  try {

    setLoading(true);

    await deleteDoc(doc(db, 'profiles', profileId));

    setMyProfiles(prev =>
      prev.filter(p => p.id !== profileId)
    );

    setProfileToDelete(null);

    alert(`Anúncio "${profileName}" removido com sucesso`);

  } catch (error: any) {

    console.error("Erro ao excluir anúncio:", error);

    alert(
      "Erro ao excluir anúncio: " +
      (error.message || "Erro desconhecido")
    );

  } finally {

    setLoading(false);

  }
};





  const handleAccountDeletion = async () => {
    try {
      if (!user) return;
      setLoading(true);
      
      // 1. Delete all profiles
      const profileQuery = query(collection(db, 'profiles'), where('userId', '==', user.uid));
      const profileSnapshot = await getDocs(profileQuery);
      
      for (const pDoc of profileSnapshot.docs) {
        // Delete the profile itself
        await deleteDoc(doc(db, 'profiles', pDoc.id));
      }

      // 2. Finally delete the user document
      await deleteDoc(doc(db, 'users', user.uid));
      
      alert("Sua conta e todos os dados associados foram removidos permanentemente. Você será deslogado agora.");
      await logout();
      onClose();
    } catch (error: any) {
      console.error("Error during account cleanup:", error);
      alert("Ocorreu um erro crítico ao remover seus dados: " + (error.message || "Erro desconhecido"));
    } finally {
      setLoading(false);
      setShowDeleteConfirm(false);
    }
  };




useEffect(() => {
  if (!user) return;

  setLoading(true);

  const q = query(
    collection(db, 'profiles'),
    where('userId', '==', user.uid)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const profiles = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    setMyProfiles(profiles);
    setLoading(false);

  }, (error) => {
    console.error("Erro ao carregar anúncios:", error);
    setLoading(false);
  });

  return () => unsubscribe();

}, [user]);






  const hasMaxAds = myProfiles.length >= 3;

  return (
    <div className="fixed inset-0 z-[70] bg-musa-black flex flex-col lg:flex-row overflow-hidden">
      {/* Sidebar Dashboard */}
      <aside className="w-full lg:w-[280px] bg-musa-dark border-r border-white/5 p-8 flex flex-col overflow-y-auto">
        <div className="flex items-center gap-4 mb-12">
          <div className="w-12 h-12 rounded-full bg-musa-gold/20 flex items-center justify-center text-musa-gold border border-musa-gold/30">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="Avatar" className="w-full h-full rounded-full object-cover" />
            ) : (
              <User size={24} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-white font-bold leading-tight line-clamp-1">{user?.displayName || 'Usuário'}</h2>
              
            </div>
            <p className="text-[9px] text-gray-500 truncate max-w-[150px]">{user?.email}</p>
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-musa-gold uppercase tracking-widest font-bold">
                {profile?.credits || 0} Créditos
              </p>
              <div className="w-1 h-1 rounded-full bg-gray-600" />
              <p className="text-[10px] text-musa-pink uppercase tracking-widest font-bold">
                {profile?.credits > 100 ? 'Musa Ouro' : profile?.credits > 0 ? 'Musa Prata' : 'Musa Free'}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          <DashboardNavItem 
            icon={Layout} 
            label="Meus Anúncios" 
            active={activeTab === 'ads'} 
            onClick={() => setActiveTab('ads')} 
          />
          <DashboardNavItem 
            icon={CreditCard} 
            label="Planos & Faturas" 
            active={activeTab === 'plans'} 
            onClick={() => setActiveTab('plans')} 
          />
          <DashboardNavItem 
            icon={Settings} 
            label="Minha Conta" 
            active={activeTab === 'account'} 
            onClick={() => setActiveTab('account')} 
          />
          
        </nav>

        <div className="mt-auto pt-8 border-t border-white/5 space-y-4">
          <button 
            onClick={onNavigateHome}
            className="flex items-center gap-3 text-sm text-gray-400 hover:text-white transition-colors w-full px-4 py-2"
          >
            <ArrowLeft size={18} />
            Voltar ao Site
          </button>
          <button 
            onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')}
            className="flex items-center gap-3 text-sm text-musa-pink hover:opacity-80 transition-colors w-full px-4 py-2"
          >
            <HelpCircle size={18} />
            Suporte WhatsApp
          </button>


{isAdmin && (
  <button
    onClick={() => setShowAdmin(true)}
    className="w-full bg-musa-gold text-black py-3 rounded-xl font-bold mb-4"
  >
    PAINEL ADMIN
  </button>
)}




          <button 
            onClick={() => { logout(); onClose(); }}
            className="flex items-center gap-3 text-sm text-red-400 hover:text-red-300 transition-colors w-full px-4 py-2"
          >
            <LogOut size={18} />
            Sair da Conta
          </button>
        </div>
      </aside>

      {/* Main Content Dashboard */}
      <main className="flex-1 overflow-y-auto bg-musa-black p-8 lg:p-12">
        <div className="max-w-5xl mx-auto">
          {activeTab === 'ads' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative"
            >
              {loading && myProfiles.length > 0 && (
                <div className="absolute inset-0 z-10 bg-musa-black/40 backdrop-blur-sm rounded-3xl flex items-center justify-center">
                  <div className="bg-musa-dark p-6 rounded-2xl border border-white/10 shadow-2xl flex flex-col items-center gap-4">
                    <Loader2 className="animate-spin text-musa-gold" size={32} />
                    <p className="text-sm font-bold text-white uppercase tracking-widest">Processando...</p>
                  </div>
                </div>
              )}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                <div>
                  <h1 className="text-4xl font-serif italic text-white mb-2">Seus <span className="text-musa-gold">Anúncios</span></h1>
                  <p className="text-gray-400">Gerencie seus anúncios ativos e acompanhe seu desempenho.</p>
                </div>
                <button 
                  onClick={() => {
                    if (hasMaxAds) {
                      alert("Você já possui 3 anúncios ativos. Remova um para criar um novo ou faça um upgrade para destacar o existente.");
                    } else {
                      onShowCreateAd();
                    }
                  }}
                  className={`px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg ${
                    hasMaxAds 
                      ? 'bg-white/5 text-gray-500 cursor-not-allowed border border-white/5' 
                      : 'gradient-gold text-black hover:scale-105 shadow-musa-gold/20'
                  }`}
                >
                  <Plus size={20} />
                  {hasMaxAds ? 'LIMITE ATINGIDO' : 'NOVO ANÚNCIO'}
                </button>
              </div>

              {loading && myProfiles.length === 0 ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="animate-spin text-musa-gold" size={32} />
                </div>
              ) : myProfiles.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myProfiles.map((profile) => (
                    <div key={profile.id} className="bg-musa-dark border border-white/5 rounded-3xl p-6 group hover:border-musa-gold/30 transition-all duration-300 shadow-xl">
                      <div className="flex gap-6">
                        <div className="w-24 h-32 rounded-2xl overflow-hidden relative flex-shrink-0 bg-musa-zinc">
                          <img 
                            src={profile.image} 
                            alt={profile.name} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          {!profile.online && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <span className="text-[8px] font-bold uppercase text-white px-2 py-1 bg-red-500/80 rounded">Offline</span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 flex flex-col py-1">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h3 className="text-xl font-bold text-white group-hover:text-musa-gold transition-colors">{profile.name}, {profile.age}</h3>
                              <p className="text-xs text-gray-400">{profile.location}</p>
                            </div>
                            <div className="flex gap-1">
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleToggleOnline(profile.id, profile.online); }}
                                className={`p-2 rounded-lg transition-colors ${profile.online ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-gray-500 hover:bg-gray-500/10'}`}
                                title={profile.online ? "Ficar Offline" : "Ficar Online"}
                              >
                                <Zap size={18} fill={profile.online ? "currentColor" : "none"} />
                              </button>
                              <button 
                                onClick={(e) => { e.stopPropagation(); onEditProfile(profile); }}
                                className="p-2 text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                                title="Editar"
                              >
                                <Edit2 size={18} />
                              </button>
                              <button 
                                onClick={(e) => { e.stopPropagation(); setProfileToDelete({ id: profile.id, name: profile.name }); }}
                                className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/5 rounded-lg transition-colors bg-red-400/5"
                                title="Excluir"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-4 mt-auto">
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <Eye size={14} className="text-musa-pink" />
                              <span className="font-bold">1.2k</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              <MessageSquare size={14} className="text-green-500" />
                              <span className="font-bold">48</span>
                            </div>
                            <div className="ml-auto">
                                <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${profile.planType !== 'PLANO FREE' ? 'bg-musa-gold/10 text-musa-gold border border-musa-gold/20' : 'bg-white/5 text-gray-500 border border-white/5'}`}>
                                  {profile.planType || 'GRÁTIS'}
                                </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-musa-dark border border-white/5 border-dashed rounded-3xl p-20 text-center">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Layout size={32} className="text-gray-600" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Nenhum anúncio ativo</h3>
                  <p className="text-gray-500 mb-8 max-w-sm mx-auto">Você ainda não possui anúncios cadastrados. Comece agora e tenha visibilidade exclusiva.</p>
                  <button 
                    onClick={onShowCreateAd}
                    className="text-musa-gold font-bold uppercase text-xs tracking-widest border-b border-musa-gold pb-1 hover:opacity-80 transition-all"
                  >
                    Criar meu primeiro anúncio
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'plans' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h1 className="text-4xl font-serif italic text-white mb-8">Gestão de <span className="text-musa-gold">Créditos</span></h1>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Current Credits */}
                <div className="md:col-span-2 bg-gradient-to-br from-musa-dark to-black border border-musa-gold/30 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-musa-gold/5 blur-[100px] -mr-32 -mt-32 rounded-full" />
                  
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 bg-musa-gold/20 rounded-full flex items-center justify-center text-musa-gold">
                      <Sparkles size={20} />
                    </div>
                    <div>
                      <p className="text-[10px] text-musa-gold uppercase font-bold tracking-widest leading-none">Saldo Disponível</p>
                      <h3 className="text-4xl font-black text-white">{profile?.credits || 0} <span className="text-sm font-normal text-gray-500 uppercase">Créditos</span></h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Status da Conta</p>
                      <span className={`text-sm font-bold flex items-center gap-1 ${profile?.credits > 0 ? 'text-emerald-500' : 'text-gray-500'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${profile?.credits > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-gray-500'}`} />
                        {profile?.credits > 0 ? 'INVESTIDORA' : 'FREE'}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Plano Base</p>
                      <span className="text-sm font-bold text-white">
                        {profile?.credits > 100 ? 'OURO' : profile?.credits > 0 ? 'PRATA' : 'BÁSICO'}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Poder de Destaque</p>
                      <span className="text-sm font-bold text-white">MAXIMIZADO</span>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Segurança HG</p>
                      <span className="text-sm font-bold text-white flex items-center gap-1">
                        <Shield size={14} className="text-musa-gold" />
                        ATIVA
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => { onClose(); onShowPricing(); }}
                      className="flex-1 gradient-gold text-black py-4 rounded-xl font-black uppercase tracking-[0.1em] text-xs flex items-center justify-center gap-2 hover:scale-[1.02] transition-all shadow-lg shadow-musa-gold/20"
                    >
                      ADQUIRIR MAIS CRÉDITOS
                    </button>
                    <button 
                      onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')}
                      className="flex-1 bg-white/5 border border-white/10 hover:bg-white/10 text-white py-4 rounded-xl font-bold transition-all text-xs uppercase tracking-widest"
                    >
                      SUPORTE FINANCEIRO
                    </button>
                  </div>
                </div>

                {/* Benefits */}
                <div className="bg-musa-dark border border-white/5 rounded-3xl p-8 shadow-xl">
                  <h4 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                    <Zap size={18} className="text-musa-gold" />
                    Benefícios Ativos
                  </h4>
                  <ul className="space-y-4">
                    <BenefitItem text="Destaque Prata na Galeria" active />
                    <BenefitItem text="Acesso a Vídeos Shorts" active />
                    <BenefitItem text="Contatos Ilimitados" active />
                    <BenefitItem text="Suporte Prioritário" active />
                    <BenefitItem text="Perfil Personalizado" active />
                    <BenefitItem text="Selo VIP Gold de Verificação" />
                  </ul>
                </div>
              </div>

              {/* Billing History */}
              <div className="mt-12">
                <h3 className="text-xl font-bold text-white mb-6">Histórico de Faturamento</h3>
                <div className="bg-musa-dark border border-white/5 rounded-3xl overflow-hidden shadow-xl">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/2">
                        <th className="px-8 py-4 text-[10px] uppercase font-bold tracking-widest text-gray-500">Fatura</th>
                        <th className="px-8 py-4 text-[10px] uppercase font-bold tracking-widest text-gray-500">Data</th>
                        <th className="px-8 py-4 text-[10px] uppercase font-bold tracking-widest text-gray-500">Valor</th>
                        <th className="px-8 py-4 text-[10px] uppercase font-bold tracking-widest text-gray-500">Status</th>
                        <th className="px-8 py-4 text-[10px] uppercase font-bold tracking-widest text-gray-500"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {profile?.paymentHistory && profile.paymentHistory.length > 0 ? (
                        profile.paymentHistory.slice().reverse().map((pay: any, idx: number) => (
                          <BillingRow 
                            key={idx}
                            id={`#${pay.paymentId?.toString().slice(-6) || 'PAY'}`} 
                            date={new Date(pay.date).toLocaleDateString('pt-BR')} 
                            amount={`R$ ${pay.amount?.toFixed(2) || '0,00'}`} 
                            status="PAGO" 
                          />
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-8 py-10 text-center text-gray-500 text-xs italic">
                            Nenhum pagamento registrado ainda.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'account' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h1 className="text-4xl font-serif italic text-white mb-8">Minha <span className="text-musa-gold">Conta</span></h1>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Profile Edit */}
                <div className="bg-musa-dark border border-white/5 rounded-3xl p-8 shadow-xl">
                  <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                    <User size={18} className="text-musa-gold" />
                    Informações Pessoais
                  </h3>
                  <form onSubmit={handleUpdateAccount} className="space-y-6">
                    <div>
                      <label className="block text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-2">Nome de Exibição</label>
                      <input 
                        type="text" 
                        value={formData.displayName}
                        onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-musa-gold/50 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-2">Email</label>
                      <input 
                        type="email" 
                        defaultValue={user?.email || ''}
                        disabled
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-gray-500 cursor-not-allowed"
                      />
                    </div>
                    <button 
                      type="submit" 
                      disabled={loading}
                      className="gradient-gold text-black px-8 py-3 rounded-xl font-bold hover:scale-105 active:scale-95 transition-all w-full disabled:opacity-50"
                    >
                      {loading ? 'SALVANDO...' : 'SALVAR ALTERAÇÕES'}
                    </button>
                  </form>
                </div>

                {/* Security */}
                <div className="space-y-8">
                  <div className="bg-musa-dark border border-white/5 rounded-3xl p-8 shadow-xl">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                      <Shield size={18} className="text-musa-gold" />
                      Segurança
                    </h3>
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-white">Senha do Portal</p>
                          <p className="text-xs text-gray-500">Última alteração há 2 meses</p>
                        </div>
                        <button 
                          onClick={() => alert("Um link para redefinição de senha foi enviado ao seu e-mail.")}
                          className="text-musa-gold text-xs font-bold uppercase tracking-widest border border-musa-gold/20 px-4 py-2 rounded-lg hover:bg-musa-gold/5"
                        >
                          Alterar
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-white">Autenticação 2FA</p>
                          <p className="text-xs text-red-500">Desativado - Recomendado ativar</p>
                        </div>
                        <div 
                          onClick={() => alert("Funcionalidade em desenvolvimento.")}
                          className="w-12 h-6 bg-white/10 rounded-full relative cursor-pointer"
                        >
                          <div className="absolute left-1 top-1 w-4 h-4 bg-musa-zinc rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-red-500/5 border border-red-500/10 rounded-3xl p-8">
                    <h3 className="text-lg font-bold text-red-400 mb-4 flex items-center gap-2">
                      <AlertCircle size={18} />
                      Zona de Perigo
                    </h3>
                    <p className="text-xs text-gray-500 mb-6 font-sans">
                      Ao excluir sua conta, todos os seus anúncios, fotos e vídeos serão permanentemente removidos. Esta ação não pode ser desfeita.
                    </p>
                    
                    {!showDeleteConfirm ? (
                      <button 
                        onClick={() => setShowDeleteConfirm(true)}
                        className="text-red-500 text-xs font-bold uppercase tracking-widest border border-red-500/20 px-6 py-3 rounded-xl hover:bg-red-500/10 transition-all w-full"
                      >
                        SOLICITAR EXCLUSÃO DE CONTA
                      </button>
                    ) : (
                      <div className="space-y-4">
                        <div className="p-4 bg-red-500/20 border border-red-500/40 rounded-xl text-center">
                           <p className="text-white text-xs font-bold mb-2">VOCÊ TEM CERTEZA?</p>
                           <p className="text-red-200 text-[10px]">Essa ação é irreversível.</p>
                        </div>
                        <div className="flex gap-4">
                          <button 
                            onClick={() => setShowDeleteConfirm(false)}
                            className="flex-1 bg-white/10 text-white text-[10px] font-bold py-3 rounded-xl"
                          >
                            CANCELAR
                          </button>
                          <button 
                            onClick={handleAccountDeletion}
                            disabled={loading}
                            className="flex-1 bg-red-600 text-white text-[10px] font-bold py-3 rounded-xl shadow-lg shadow-red-500/40"
                          >
                            {loading ? 'EXCLUINDO...' : 'SIM, EXCLUIR TUDO'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          
                      </div>
      </main>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {profileToDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-musa-dark border border-white/10 rounded-[2rem] p-8 max-w-sm w-full text-center shadow-2xl"
            >
              <div className="w-16 h-16 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Excluir Anúncio?</h3>
              <p className="text-sm text-gray-400 mb-8 font-sans">
                Deseja realmente excluir o anúncio de <strong>{profileToDelete.name}</strong>? Esta ação é irreversível e removerá todos os vídeos associados.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setProfileToDelete(null)}
                  className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition-colors font-sans text-xs uppercase tracking-widest"
                >
                  Cancelar
                </button>
                <button 
                  onClick={() => handleDeleteProfile(profileToDelete.id, profileToDelete.name)}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-red-500/20 font-sans text-xs uppercase tracking-widest"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
{showAdmin && <AdminDashboard />}
    </div>
  );
}

function DashboardNavItem({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-300 font-bold text-sm ${
        active 
          ? 'bg-musa-gold text-black shadow-lg shadow-musa-gold/20' 
          : 'text-gray-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <Icon size={20} />
      {label}
    </button>
  );
}

function BenefitItem({ text, active }: { text: string, active?: boolean }) {
  return (
    <li className={`flex items-center gap-3 text-xs ${active ? 'text-white' : 'text-gray-600'}`}>
      <div className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-musa-gold' : 'bg-gray-800'}`} />
      {text}
    </li>
  );
}

function BillingRow({ id, date, amount, status }: { id: string, date: string, amount: string, status: string }) {
  return (
    <tr>
      <td className="px-8 py-5 text-sm font-bold text-white">{id}</td>
      <td className="px-8 py-5 text-sm text-gray-400">{date}</td>
      <td className="px-8 py-5 text-sm font-bold text-white">{amount}</td>
      <td className="px-8 py-5">
        <span className="text-[10px] font-bold uppercase px-2 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded">
          {status}
        </span>
      </td>
      <td className="px-8 py-5 text-right">
        <button className="text-gray-500 hover:text-white">
          <ChevronRight size={18} />
        </button>
      </td>
    </tr>
  );
}
