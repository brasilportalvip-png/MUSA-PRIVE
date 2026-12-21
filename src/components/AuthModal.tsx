import React, { useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth, db, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  enviarConfirmacaoEmail, sendPasswordResetEmail,
} from '../lib/firebase';
import Logo from './Logo';

type Mode = 'login' | 'signup' | 'reset';

const ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Este e-mail já tem cadastro. Faça login.',
  'auth/weak-password': 'Use uma senha com pelo menos 8 caracteres.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.',
  'auth/network-request-failed': 'Sem conexão. Verifique sua internet.',
  'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
  'auth/user-disabled': 'Esta conta foi bloqueada. Fale com o suporte.',
  'auth/internal-error': 'Serviço de login indisponível no momento. Tente novamente.',
};

export default function AuthModal({ isOpen, onClose, initialMode = 'login' }: { isOpen: boolean; onClose: () => void; initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // E-mail que já tem conta (inclusive conta antiga ou esquecida): ajuda a entrar ou recuperar a senha.
  const [contaExistente, setContaExistente] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', terms: false, website: '' });

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.website) return; // honeypot anti-robô
    setLoading(true);
    setError(null);
    setInfo(null);
    setContaExistente(false);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, form.email.trim(), form.password);
        onClose();
      } else if (mode === 'reset') {
        await sendPasswordResetEmail(auth, form.email.trim());
        setInfo('Enviamos um link para redefinir sua senha. Confira sua caixa de entrada e o spam.');
      } else {
        if (form.password.length < 8) throw { code: 'auth/weak-password' };
        if (!form.terms) throw new Error('Você precisa ter 18 anos ou mais e aceitar os Termos de Uso.');
        const cred = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
        await updateProfile(cred.user, { displayName: form.name.trim().slice(0, 80) });
        await setDoc(doc(db, 'users', cred.user.uid), {
          displayName: form.name.trim().slice(0, 80),
          email: cred.user.email,
          createdAt: serverTimestamp(),
          acceptedTermsAt: serverTimestamp(),
        });
        await enviarConfirmacaoEmail(cred.user).catch(() => {});
        setInfo('Conta criada! Enviamos um e-mail de confirmação — confirme para publicar seu anúncio.');
        setTimeout(onClose, 2200);
      }
    } catch (err: any) {
      if (err?.code === 'auth/email-already-in-use') {
        setContaExistente(true);
        return;
      }
      setError(ERRORS[err?.code] || (err?.code ? `Não foi possível concluir (${err.code}). Tente novamente.` : err?.message) || 'Não foi possível concluir. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const title = mode === 'login' ? 'Bem-vinda de volta' : mode === 'signup' ? 'Criar minha conta' : 'Recuperar senha';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md glass rounded-[2rem] overflow-hidden shadow-2xl" role="dialog" aria-modal="true" aria-label={title}>
        <button onClick={onClose} aria-label="Fechar" className="absolute top-5 right-5 p-2 text-gray-400 hover:text-white"><X size={20} /></button>
        <div className="p-8 pb-2 text-center">
          <Logo className="mx-auto mb-3" />
          <h2 className="text-2xl font-bold">{title}</h2>
          <p className="text-gray-400 text-sm mt-1">
            {mode === 'signup' ? 'Anuncie grátis por 45 dias. Sem cartão de crédito.' : mode === 'login' ? 'Acesse seu painel para gerenciar seu anúncio.' : 'Informe o e-mail da sua conta.'}
          </p>
        </div>

        <form onSubmit={submit} className="p-8 pt-5 space-y-4" noValidate>
          {error && <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-2 text-red-400 text-sm"><AlertCircle size={17} className="shrink-0" /> {error}</div>}
          {contaExistente && (
            <div className="p-4 bg-musa-gold/10 border border-musa-gold/40 rounded-2xl text-sm text-gray-200 space-y-3" data-testid="conta-existente">
              <p className="font-bold text-musa-gold">Este e-mail já tem uma conta na Musa Privé.</p>
              <p>Pode ser uma conta que você criou antes e esqueceu. Use a mesma conta: seus dados e seu anúncio continuam lá.</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={() => { setContaExistente(false); setMode('login'); }} className="flex-1 px-4 py-2.5 rounded-full bg-musa-gold text-black text-xs font-black uppercase tracking-widest">Entrar com este e-mail</button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    try {
                      await sendPasswordResetEmail(auth, form.email.trim());
                      setContaExistente(false);
                      setMode('login');
                      setInfo(`Enviamos um link para ${form.email.trim()} criar uma senha nova. Confira a caixa de entrada e o spam, troque a senha e entre aqui.`);
                    } catch (e: any) {
                      setError(ERRORS[e?.code] || 'Não consegui enviar agora. Tente de novo em alguns minutos.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="flex-1 px-4 py-2.5 rounded-full border border-musa-gold text-musa-gold text-xs font-black uppercase tracking-widest"
                >
                  Esqueci a senha
                </button>
              </div>
              <p className="text-xs text-gray-400">Depois de entrar, se o e-mail ainda não estiver confirmado, o painel mostra o botão para reenviar a confirmação.</p>
            </div>
          )}
          {info && <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2 text-emerald-300 text-sm"><CheckCircle2 size={17} className="shrink-0" /> {info}</div>}

          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" aria-hidden="true" />

          {mode === 'signup' && (
            <Input icon={User} label="Nome" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Como devemos te chamar?" autoComplete="name" required />
          )}
          <Input icon={Mail} label="E-mail" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="voce@email.com" autoComplete="email" required />
          {mode !== 'reset' && (
            <div className="relative">
              <Input icon={Lock} label="Senha" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(v) => setForm({ ...form, password: v })}
                placeholder={mode === 'signup' ? 'Mínimo 8 caracteres' : '••••••••'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Mostrar senha" className="absolute right-4 bottom-4 text-gray-400 hover:text-white">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}

          {mode === 'signup' && (
            <label className="flex items-start gap-3 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} className="mt-0.5 accent-[#D4AF37] w-4 h-4" />
              <span>Declaro ter <strong>18 anos ou mais</strong> e aceito os <a href="/termos-de-uso" target="_blank" className="text-musa-gold underline">Termos de Uso</a> e a <a href="/politica-de-privacidade" target="_blank" className="text-musa-gold underline">Política de Privacidade</a>.</span>
            </label>
          )}

          <button type="submit" disabled={loading} className="w-full gradient-pink text-white py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-xl shadow-musa-red/30 hover:brightness-110 disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta grátis' : 'Enviar link'}
            <ArrowRight size={17} />
          </button>

          <div className="text-center text-sm text-gray-400 space-y-2 pt-1">
            {mode === 'login' && (
              <>
                <p>Ainda não tem conta? <button type="button" onClick={() => setMode('signup')} className="text-musa-gold font-bold hover:underline">Cadastre-se grátis</button></p>
                <p><button type="button" onClick={() => setMode('reset')} className="text-xs hover:text-white">Esqueci minha senha</button></p>
              </>
            )}
            {mode !== 'login' && <p>Já tem conta? <button type="button" onClick={() => setMode('login')} className="text-musa-gold font-bold hover:underline">Entrar</button></p>}
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function Input({ icon: Icon, label, value, onChange, ...rest }: { icon: any; label: string; value: string; onChange: (v: string) => void; [k: string]: any }) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase font-black tracking-widest text-gray-500 ml-3">{label}</span>
      <span className="relative block">
        <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
        <input value={value} onChange={(e) => onChange(e.target.value)} {...rest} className="w-full bg-black/50 border border-white/10 rounded-2xl py-3.5 pl-12 pr-12 text-sm focus:border-musa-gold focus:outline-none transition-colors" />
      </span>
    </label>
  );
}
