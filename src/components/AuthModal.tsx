import React, { useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, AlertCircle, ArrowRight, Sparkles } from 'lucide-react';
import { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, formData.email, formData.password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
        await updateProfile(userCredential.user, {
          displayName: formData.name
        });
        
        // Initialize user document in Firestore
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          displayName: formData.name,
          email: formData.email,
          createdAt: serverTimestamp(),
          vipStatus: 'FREE',
        });
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      let message = 'Ocorreu um erro ao processar sua solicitação.';
      
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        message = 'E-mail ou senha incorretos.';
      } else if (err.code === 'auth/email-already-in-use') {
        message = 'Este e-mail já está em uso.';
      } else if (err.code === 'auth/weak-password') {
        message = 'A senha deve ter pelo menos 6 caracteres.';
      } else if (err.code === 'auth/invalid-email') {
        message = 'E-mail inválido.';
      }
      
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-md bg-musa-dark border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="p-8 pb-4">
            <button 
              onClick={onClose}
              className="absolute top-6 right-6 p-2 text-gray-500 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>

            <h2 className="text-3xl font-bold mb-2">
              {isLogin ? 'Bem-vinda de ' : 'Criar minha '}
              <span className="text-musa-pink">{isLogin ? 'volta' : 'conta'}</span>
            </h2>
            <p className="text-gray-400 text-sm">
              {isLogin 
                ? 'Acesse sua conta para gerenciar seus anúncios e contatos.' 
                : 'Junte-se à elite das acompanhantes no Musa Privé.'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-8 pt-4 space-y-4">
            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-500 text-sm"
              >
                <AlertCircle size={18} />
                <div className="flex-1">
                  {error}
                </div>
                <button 
                  type="button"
                  onClick={() => setError(null)}
                  className="text-[10px] uppercase font-bold tracking-widest hover:underline"
                >
                  Editar
                </button>
              </motion.div>
            )}

            {!isLogin && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold tracking-widest text-gray-500 ml-4">Nome Completo</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input 
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-musa-black border border-white/5 rounded-2xl py-4 pl-12 pr-4 text-sm focus:border-musa-pink focus:outline-none transition-all"
                    placeholder="Seu nome"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-gray-500 ml-4">E-mail</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-musa-black border border-white/5 rounded-2xl py-4 pl-12 pr-4 text-sm focus:border-musa-pink focus:outline-none transition-all"
                  placeholder="exemplo@email.com"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold tracking-widest text-gray-500 ml-4">Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-musa-black border border-white/5 rounded-2xl py-4 pl-12 pr-12 text-sm focus:border-musa-pink focus:outline-none transition-all"
                  placeholder="••••••••"
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              type="submit"
              disabled={loading}
              className="w-full gradient-pink text-white py-4 rounded-2xl font-bold uppercase tracking-widest text-sm shadow-xl shadow-musa-pink/20 hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group mb-6"
            >
              {loading ? 'Carregando...' : (isLogin ? 'Entrar Agora' : 'Criar Conta')}
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>

            <div className="p-4 bg-musa-pink/5 border border-musa-pink/10 rounded-2xl flex gap-3 text-[10px]">
              <Sparkles className="text-musa-pink shrink-0" size={16} />
              <div className="space-y-1">
                <p className="text-musa-pink font-extrabold uppercase tracking-widest">Dica da Professora Musa AI:</p>
                <p className="text-gray-400 leading-relaxed italic">
                  "Lembre-se de usar uma senha forte. No Modelo Padrão Musa, a segurança e a pontuação correta andam de mãos dadas com o sucesso!"
                </p>
              </div>
            </div>
          </form>

          {/* Footer */}
          <div className="p-8 pt-0 text-center">
            <p className="text-gray-500 text-sm">
              {isLogin ? 'Ainda não tem conta?' : 'Já possui uma conta?'}
              <button 
                onClick={() => setIsLogin(!isLogin)}
                className="ml-2 text-musa-pink font-bold hover:underline"
              >
                {isLogin ? 'Cadastre-se' : 'Faça Login'}
              </button>
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
