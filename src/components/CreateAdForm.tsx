import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import imageCompression from 'browser-image-compression';
import { 
  X, Camera, CheckCircle2, ArrowRight, ArrowLeft, 
  MapPin, Phone, User, Calendar, MessageSquare,
  Sparkles, ShieldCheck, Heart, Trash2
} from 'lucide-react';
// import { ref, uploadBytes, getDownloadURL, uploadBytesResumable } from 'firebase/storage';
import axios from 'axios';
import { db, auth } from '../lib/firebase';
import { collection, updateDoc, setDoc, doc, serverTimestamp, runTransaction, getDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firebaseUtils';
import { useAuth } from '../lib/AuthContext';

const AD_PUBLISH_COST = 0;

interface CreateAdFormProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (data: any) => void;
  initialData?: any;
  editId?: string;
  selectedPlan?: string | null;
}

const CATEGORIES = [
  { id: 'acompanhantes', name: 'Acompanhantes' },
  { id: 'trans', name: 'Trans' },
  { id: 'homens', name: 'Homens' },
  { id: 'duplas', name: 'Duplas' },
  { id: 'massagem', name: 'Massagem' },
];

export default function CreateAdForm({ isOpen, onClose, onComplete, initialData, editId, selectedPlan }: CreateAdFormProps) {
  const { profile } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  
  // Estados para controle de upload individual
  const [mediaStatus, setMediaStatus] = useState<Record<string, {
    status: 'idle' | 'uploading' | 'success' | 'error';
    progress: number;
    error?: string;
  }>>({});

  const [formData, setFormData] = useState({
    name: '',
    age: '',
    location: '',
    phone: '',
    description: '',
    category: 'acompanhantes',
    images: [] as string[],
    videos: [] as string[],
    height: '',
    weight: '',
    ethnicity: '',
    services: [] as string[],
    price: '',
    ...initialData
  });

  const [mediaFiles, setMediaFiles] = useState<Record<string, File>>({});

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        const existingImages = initialData.images || (initialData.image ? [initialData.image] : []);
        const existingVideos = initialData.videos || [];
        
        setFormData(prev => ({
          ...prev,
          name: initialData.name || '',
          age: initialData.age || '',
          location: initialData.location || '',
          phone: initialData.phone || '',
          description: initialData.description || '',
          category: initialData.category || 'acompanhantes',
          height: initialData.height || '',
          weight: initialData.weight || '',
          ethnicity: initialData.ethnicity || '',
          services: initialData.services || [],
          price: initialData.price || '',
          ...initialData,
          images: existingImages,
          videos: existingVideos
        }));
      } else {
        setFormData({
          name: '',
          age: '',
          location: '',
          phone: '',
          description: '',
          category: 'acompanhantes',
          images: [],
          videos: [],
          height: '',
          weight: '',
          ethnicity: '',
          services: [],
          price: '',
        });
        setMediaFiles({});
        setMediaStatus({});
      }
      setStep(1);
    }
  }, [isOpen, initialData]);

  // Função core de upload para reuso (imediato e retry)
const uploadMediaFile = async (tempUrl: string, file: File, type: 'image' | 'video') => {
  try {
    setMediaStatus(prev => ({
      ...prev,
      [tempUrl]: { status: 'uploading', progress: 30 }
    }));

    const reader = new FileReader();

    reader.readAsDataURL(file);

    reader.onloadend = async () => {
      try {
        const base64data = reader.result;

        const response = await axios.post('/api/upload', {
          file: base64data
        });

        const finalUrl = response.data.url;

        setMediaStatus(prev => ({
          ...prev,
          [tempUrl]: { status: 'success', progress: 100 }
        }));

        setFormData(prev => ({
          ...prev,
          images: type === 'image'
            ? prev.images.map(u => u === tempUrl ? finalUrl : u)
            : prev.images,

          videos: type === 'video'
            ? prev.videos.map(u => u === tempUrl ? finalUrl : u)
            : prev.videos,
        }));

      } catch (error) {
        console.error(error);

        setMediaStatus(prev => ({
          ...prev,
          [tempUrl]: {
            status: 'error',
            progress: 0,
            error: 'Falha no upload'
          }
        }));
      }
    };

  } catch (error) {
    console.error(error);
  }
};
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const fileList = Array.from(files);
    
    // Limites de tamanho
    const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
    const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50MB

    setIsCompressing(true);
    try {
      for (const file of fileList) {
        if (file.type.startsWith('image/')) {
          if (file.size > MAX_IMAGE_SIZE) {
            alert(`A imagem ${file.name} é muito grande. O limite é 10MB.`);
            continue;
          }
          if (formData.images.length >= 8) break;
          
          try {
            const options = {
              maxSizeMB: 1,
              maxWidthOrHeight: 1200,
              useWebWorker: true,
            };
            
            const compressedFile = await imageCompression(file, options);
            const url = URL.createObjectURL(compressedFile);
            
            setMediaFiles(prev => ({ ...prev, [url]: compressedFile }));
            setFormData(prev => ({ ...prev, images: [...prev.images, url] }));
            
            // Inicia upload imediato
            uploadMediaFile(url, compressedFile, 'image');
          } catch (error) {
            console.error('Erro ao compactar imagem:', error);
            const url = URL.createObjectURL(file);
            setMediaFiles(prev => ({ ...prev, [url]: file }));
            setFormData(prev => ({ ...prev, images: [...prev.images, url] }));
            uploadMediaFile(url, file, 'image');
          }
        } else if (file.type.startsWith('video/')) {
          if (file.size > MAX_VIDEO_SIZE) {
            alert(`O vídeo ${file.name} é muito grande. O limite é 50MB.`);
            continue;
          }
          if (formData.videos.length >= 2) break;

          const url = URL.createObjectURL(file);
          setMediaFiles(prev => ({ ...prev, [url]: file }));
          setFormData(prev => ({ ...prev, videos: [...prev.videos, url] }));
          
          // Inicia upload imediato
          uploadMediaFile(url, file, 'video');
        }
      }
    } finally {
      setIsCompressing(false);
    }
  };

  const removeImage = (index: number) => {
    const urlToRemove = formData.images[index];
    if (urlToRemove?.startsWith('blob:')) {
      URL.revokeObjectURL(urlToRemove);
    }
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const removeVideo = (index: number) => {
    const urlToRemove = formData.videos[index];
    if (urlToRemove?.startsWith('blob:')) {
      URL.revokeObjectURL(urlToRemove);
    }
    setFormData(prev => ({
      ...prev,
      videos: prev.videos.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async () => {
    if (!auth.currentUser) {
      alert("Sessão expirada. Por favor, faça login novamente.");
      return;
    }
    
    // Basic validation
    if (!formData.name || !formData.location) {
      alert("Por favor, preencha o nome e a localização.");
      setStep(1);
      return;
    }

    setLoading(true);
    console.log("Iniciando publicação do anúncio...", editId ? "Edição" : "Novo");

    try {
      // Verifica se há uploads pendentes ou com erro
      const pendingUploads = Object.values(mediaStatus).some(s => s.status === 'uploading');
      const failedUploads = Object.values(mediaStatus).some(s => s.status === 'error');

      if (pendingUploads) {
        alert("Aguarde o carregamento das mídias antes de publicar.");
        setLoading(false);
        return;
      }

      if (failedUploads) {
        alert("Corrija as mídias que falharam antes de publicar.");
        setLoading(false);
        return;
      }

      // Nesse ponto as URLs no formData podem ser blobs ou URLs finais
      
      // Vamos garantir que temos as URLs finais. Se ainda houver blobs, tentaremos um upload manual final aqui.
      

            const storageImages = formData.images.filter(img => img.startsWith('http'));
const storageVideos = formData.videos.filter(vid => vid.startsWith('http'));

      const finalImages = storageImages.filter(img => img && img.startsWith('http'));
      const finalVideos = storageVideos.filter(vid => vid && vid.startsWith('http'));

      if (finalImages.length === 0 && formData.images.length > 0) {
        throw new Error("Não foi possível processar suas fotos. Verifique sua conexão ou tente fotos menores.");
      }

      // Montar payload limpo
      const payload: any = {
        name: formData.name?.trim() || '',
        age: parseInt(formData.age) || 0,
        location: formData.location?.trim() || '',
        phone: formData.phone?.trim() || '',
        description: formData.description?.trim() || '',
        category: formData.category || 'acompanhantes',
        images: finalImages,
        image: finalImages[0] || '', // Campo singular para compatibilidade
        videos: finalVideos,
        height: formData.height || '',
        weight: formData.weight || '',
        ethnicity: formData.ethnicity || '',
        services: formData.services || [],
        price: formData.price?.trim() || (formData as any).pricing || '',
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        updatedAt: serverTimestamp(),
        active: true,
        online: true
      };

      // Preservar dados de plano se já existirem
      if (formData.plan) payload.plan = formData.plan;
      if (formData.planType) payload.planType = formData.planType;
      if (formData.vip !== undefined) payload.vip = formData.vip;
      if (formData.isVip !== undefined) payload.isVip = formData.isVip;

      if (selectedPlan) {
        payload.plan = selectedPlan;
        payload.planType = selectedPlan;
        const isVip = ['Diamond', 'Black', 'VIP DIAMANTE', 'VIP DIAMANTE PLUS'].some(p => 
          selectedPlan.toUpperCase().includes(p.toUpperCase())
        );
        payload.vip = isVip;
        payload.isVip = isVip;
      }

      if (editId) {
        console.log("Salvando alterações no perfil:", editId);
        await updateDoc(doc(db, 'profiles', editId), payload);
        onComplete({ ...payload, id: editId });


} else {

  const newProfileRef = doc(collection(db, 'profiles'));




  const cleanPayload = {
  ...payload,
  userId: auth.currentUser?.uid || '',
  createdAt: new Date(),
  verified: false,
  rating: 5.0,
  id: newProfileRef.id,
};

console.log(cleanPayload);

await setDoc(newProfileRef, cleanPayload);
console.log("FIRESTORE SALVO COM ID:", newProfileRef.id);

console.log("SALVO FIRESTORE");

onComplete(cleanPayload);

     
        
        
      }
    } catch (error: any) {
      console.error("Erro fatal no salvamento:", error);
      let errorMsg = error.message || 'Erro desconhecido';
      
      // Tentar limpar mensagens de erro do Firestore que vêm em JSON
      try {
        if (errorMsg.startsWith('{')) {
          const parsed = JSON.parse(errorMsg);
          errorMsg = parsed.error || errorMsg;
        }
      } catch (e) {}
      
      alert(`Não foi possível salvar o anúncio.\nCausa: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => s - 1);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto flex items-start md:items-center justify-center p-2 md:p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/70" 
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-4xl bg-musa-dark border border-white/10 rounded-[2rem] overflow-hidden flex flex-col md:flex-row h-[95vh] md:h-auto"
      >
        {/* Sidebar Info */}
        <div className="hidden md:flex md:w-80 bg-musa-dark p-12 text-white flex-col shrink-0">
          <div className="mb-12">
            <h2 className="text-3xl font-serif italic mb-2">Criar Seu</h2>
            <h3 className="text-5xl font-black uppercase tracking-tighter">Anúncio</h3>
            {selectedPlan && (
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-bold uppercase tracking-widest text-white">
                <Sparkles size={14} />
                {selectedPlan.toLowerCase().includes('plano') ? selectedPlan : `Plano ${selectedPlan}`}
              </div>
            )}
          </div>

          <div className="space-y-4 md:space-y-6 flex-1 overflow-y-auto">
            {[
              { n: 1, t: "Informações Básicas" },
              { n: 2, t: "Fotos e Mídia" },
              { n: 3, t: "Descrição e Estilo" },
              { n: 4, t: "Revisão Final" }
            ].map((s) => (
              <div key={s.n} className={`flex items-center gap-4 transition-all ${step >= s.n ? 'opacity-100' : 'opacity-40'}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold ${step === s.n ? 'bg-white text-musa-pink border-white scale-110 shadow-xl' : 'border-white/30'}`}>
                  {step > s.n ? <CheckCircle2 size={20} /> : s.n}
                </div>
                <span className="font-bold text-sm uppercase tracking-wider">{s.t}</span>
              </div>
            ))}
          </div>

          <div className="mt-12 pt-8 border-t border-white/20">
            <div className="flex items-center gap-3 text-white/70 text-xs italic">
              <ShieldCheck size={18} />
              <span>Seus dados estão protegidos sob criptografia de ponta a ponta.</span>
            </div>
          </div>
        </div>

        {/* Form Content */}
        <div className="flex-1 overflow-y-auto bg-musa-dark p-8 md:p-14 custom-scrollbar">
          <button 
            onClick={onClose}
            className="absolute top-8 right-8 text-white/40 hover:text-white transition-colors"
          >
            <X size={32} />
          </button>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div>
                  <h4 className="text-2xl font-bold text-white mb-6">Primeiro, conte-nos quem você é</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <User size={14} className="text-musa-pink" />
                            Nome Artístico
                        </label>
                        <input 
                            required
                            value={formData.name}
                            onChange={e => setFormData({...formData, name: e.target.value})}
                            placeholder="Como você quer ser vista?"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all font-medium"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Calendar size={14} className="text-musa-pink" />
                            Idade
                        </label>
                        <input 
                            required
                            type="number"
                            min="18"
                            max="100"
                            value={formData.age}
                            onChange={e => setFormData({...formData, age: e.target.value})}
                            placeholder="Sua idade atual"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all font-medium"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <MapPin size={14} className="text-musa-pink" />
                            Cidade e Estado
                        </label>
                        <input 
                            required
                            value={formData.location}
                            onChange={e => setFormData({...formData, location: e.target.value})}
                            placeholder="Ex: São Paulo, SP"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all font-medium"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Phone size={14} className="text-musa-pink" />
                            WhatsApp / Telefone
                        </label>
                        <input 
                            value={formData.phone}
                            onChange={e => setFormData({...formData, phone: e.target.value})}
                            placeholder="(00) 0 0000-0000"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all font-medium"
                        />
                    </div>
                  </div>
                </div>

                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4 block">Categoria do Anúncio</label>
                    <div className="flex flex-wrap gap-3">
                        {CATEGORIES.map(cat => (
                            <button 
                                key={cat.id}
                                onClick={() => setFormData({...formData, category: cat.id})}
                                className={`px-6 py-3 rounded-full text-sm font-bold transition-all border ${
                                    formData.category === cat.id 
                                    ? 'bg-musa-pink text-white border-musa-pink' 
                                    : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/30'
                                }`}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center mb-10">
                    <h4 className="text-2xl font-bold text-white mb-2">Sua galeria de mídia</h4>
                    <p className="text-gray-400">Adicione até 8 fotos e 2 vídeos. Arquivos profissionais atraem 4x mais clientes.</p>
                </div>

                <div className="space-y-8">
                  <div>
                    <h5 className="text-sm font-bold text-gray-500 uppercase mb-4 tracking-widest">Fotos (Máx 8)</h5>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {formData.images.map((img, idx) => {
                            const status = mediaStatus[img] || { status: 'success', progress: 100 };
                            return (
                                <div key={idx} className="aspect-[3/4] rounded-2xl bg-white/5 border border-white/10 overflow-hidden relative group">
                                    <img src={img} className="w-full h-full object-cover" alt={`Preview ${idx + 1}`} />
                                    
                                    {/* Overlay de Status */}
                                    {status.status === 'uploading' && (
                                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-4">
                                            <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden mb-2">
                                                <motion.div 
                                                    className="h-full bg-musa-pink shadow-[0_0_10px_#FF1493]"
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${status.progress}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] font-bold text-white uppercase tracking-widest">{Math.round(status.progress)}%</span>
                                        </div>
                                    )}

                                    {status.status === 'error' && (
                                        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-4 text-center">
                                            <span className="text-red-400 text-[10px] font-black uppercase mb-3">Falha</span>
                                            <button 
                                                onClick={() => {
                                                  const file = mediaFiles[img];
                                                  if (file) uploadMediaFile(img, file, 'image');
                                                }}
                                                className="bg-musa-pink text-white px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-tighter hover:scale-105 active:scale-95 transition-all"
                                            >
                                                Tentar Denovo
                                            </button>
                                        </div>
                                    )}

                                    {status.status === 'success' && img.startsWith('http') && (
                                        <div className="absolute top-2 left-2 bg-green-500/80 p-1 rounded-full text-white">
                                            <CheckCircle2 size={12} />
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => removeImage(idx)}
                                        className="absolute top-2 right-2 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            );
                        })}
                        {formData.images.length < 8 && (
                            <label className={`aspect-[3/4] rounded-2xl bg-white/5 border-2 border-dashed border-white/10 ${isCompressing ? 'opacity-50 cursor-not-allowed' : 'hover:border-musa-pink/40 hover:bg-musa-pink/5 cursor-pointer'} transition-all flex flex-col items-center justify-center gap-3`}>
                                <input 
                                    type="file" 
                                    className="hidden" 
                                    multiple 
                                    accept="image/*" 
                                    onChange={handleFileUpload} 
                                    disabled={isCompressing}
                                />
                                <div className="w-12 h-12 rounded-full gradient-pink/20 flex items-center justify-center text-musa-pink">
                                    {isCompressing ? (
                                      <motion.div
                                        animate={{ rotate: 360 }}
                                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                      >
                                        <Sparkles size={24} />
                                      </motion.div>
                                    ) : (
                                      <Camera size={24} />
                                    )}
                                </div>
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest text-center px-4">
                                    {isCompressing ? 'Processando...' : 'Adicionar Fotos'}
                                </span>
                            </label>
                        )}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-sm font-bold text-gray-500 uppercase mb-4 tracking-widest">Vídeos (Máx 2)</h5>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {formData.videos.map((vid, idx) => {
                            const status = mediaStatus[vid] || { status: 'success', progress: 100 };
                            return (
                                <div key={idx} className="aspect-[3/4] rounded-2xl bg-white/5 border border-white/10 overflow-hidden relative group">
                                    <video src={vid} className="w-full h-full object-cover" autoPlay muted loop playsInline />
                                    
                                    {/* Overlay de Status */}
                                    {status.status === 'uploading' && (
                                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-4">
                                            <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden mb-2">
                                                <motion.div 
                                                    className="h-full bg-blue-400 shadow-[0_0_10px_#60A5FA]"
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${status.progress}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] font-bold text-white uppercase tracking-widest">{Math.round(status.progress)}%</span>
                                        </div>
                                    )}

                                    {status.status === 'error' && (
                                        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-4 text-center">
                                            <span className="text-red-400 text-[10px] font-black uppercase mb-3">Erro no Vídeo</span>
                                            <button 
                                                onClick={() => {
                                                  const file = mediaFiles[vid];
                                                  if (file) uploadMediaFile(vid, file, 'video');
                                                }}
                                                className="bg-blue-500 text-white px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-tighter"
                                            >
                                                Repetir
                                            </button>
                                        </div>
                                    )}

                                    {status.status === 'success' && vid.startsWith('http') && (
                                        <div className="absolute top-2 left-2 bg-green-500/80 p-1 rounded-full text-white">
                                            <CheckCircle2 size={12} />
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => removeVideo(idx)}
                                        className="absolute top-2 right-2 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            );
                        })}
                        {formData.videos.length < 2 && (
                            <label className={`aspect-[3/4] rounded-2xl bg-white/5 border-2 border-dashed border-white/10 ${isCompressing ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-400/40 hover:bg-blue-400/5 cursor-pointer'} transition-all flex flex-col items-center justify-center gap-3`}>
                                <input 
                                    type="file" 
                                    className="hidden" 
                                    accept="video/*" 
                                    onChange={handleFileUpload} 
                                    disabled={isCompressing}
                                />
                                <div className="w-12 h-12 rounded-full bg-blue-400/20 flex items-center justify-center text-blue-400">
                                    <Sparkles size={24} />
                                </div>
                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest text-center px-4">Adicionar Vídeo</span>
                            </label>
                        )}
                    </div>
                  </div>
                </div>

                <div className="bg-musa-dark-lighter p-6 rounded-3xl border border-musa-pink/10 flex gap-4 items-start">
                    <div className="w-10 h-10 rounded-full bg-musa-pink/10 flex items-center justify-center text-musa-pink shrink-0">
                        <Sparkles size={20} />
                    </div>
                    <div>
                        <h5 className="text-white font-bold mb-1">Dica Profissional</h5>
                        <p className="text-xs text-gray-400 leading-relaxed">Certifique-se de que as imagens tenham boa iluminação. Vídeos curtos de apresentação aumentam a conversão em até 300%.</p>
                    </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div>
                    <h4 className="text-2xl font-bold text-white mb-6">Fale mais sobre você</h4>
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <MessageSquare size={14} className="text-musa-pink" />
                                Descrição do Anúncio
                            </label>
                            <textarea 
                                value={formData.description}
                                onChange={e => setFormData({...formData, description: e.target.value})}
                                placeholder="Conte sobre suas especialidades, estilo e o que os clientes podem esperar de um encontro com você..."
                                className="w-full bg-white/5 border border-white/10 rounded-3xl px-6 py-6 text-white focus:outline-none focus:border-musa-pink/50 transition-all font-medium h-48 resize-none"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Peso (kg)</label>
                                <input 
                                    value={formData.weight}
                                    onChange={e => setFormData({...formData, weight: e.target.value})}
                                    placeholder="Ex: 58kg"
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Altura (m)</label>
                                <input 
                                    value={formData.height}
                                    onChange={e => setFormData({...formData, height: e.target.value})}
                                    placeholder="Ex: 1.68m"
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Valor do Cache (Mínimo)</label>
                            <input 
                                value={formData.price}
                                onChange={e => setFormData({...formData, price: e.target.value})}
                                placeholder="Ex: R$ 200,00 por hora"
                                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-musa-pink/50 transition-all"
                            />
                        </div>
                    </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-10"
              >
                <div className="w-24 h-24 bg-musa-pink/10 rounded-full flex items-center justify-center text-musa-pink mx-auto mb-8 shadow-2xl shadow-musa-pink/20">
                    <Heart size={48} fill="currentColor" />
                </div>
                <h4 className="text-3xl font-serif italic text-white mb-4">Tudo Pronto!</h4>
                <p className="text-gray-400 mb-6 max-w-md mx-auto">
  Seu anúncio passará por uma breve revisão de segurança antes de ser publicado em destaque mundial.
</p>

<div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 text-left space-y-4 max-w-md mx-auto mb-10">
                    <div className="flex justify-between border-b border-white/5 pb-4">
                        <span className="text-gray-500 text-sm">Nome Público</span>
                        <span className="text-white font-bold">{formData.name}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 pb-4">
                        <span className="text-gray-500 text-sm">Localização</span>
                        <span className="text-white font-bold">{formData.location}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-500 text-sm">Plano Selecionado</span>
                        <span className="text-musa-gold font-bold uppercase tracking-widest text-xs">{selectedPlan || 'Grátis'}</span>
                    </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation Buttons */}
          <div className="mt-12 flex items-center justify-between gap-4">
            {step > 1 ? (
              <button 
                onClick={prevStep}
                className="flex items-center gap-2 text-gray-500 font-bold hover:text-white transition-colors"
              >
                <ArrowLeft size={18} />
                Voltar
              </button>
            ) : <div />}

            <button 
              onClick={step === 4 ? handleSubmit : nextStep}
              disabled={loading || isCompressing}
              className="gradient-pink text-white px-10 py-4 rounded-full font-black text-sm uppercase tracking-widest shadow-xl shadow-musa-pink/30 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:scale-100"
            >
              {loading ? 'Processando...' : isCompressing ? 'Comprimindo...' : step === 4 ? 'Publicar Agora' : 'Próximo Passo'}
              <ArrowRight size={18} strokeWidth={3} />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
