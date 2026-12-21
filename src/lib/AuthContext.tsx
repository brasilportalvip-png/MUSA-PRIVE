import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, db, atualizarContaConfirmada } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot, DocumentData } from 'firebase/firestore';
import { api } from './api';

interface AuthContextType {
  user: User | null;
  profile: DocumentData | null;
  isAdmin: boolean;
  loading: boolean;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  /** Relê a conta: se o e-mail já foi confirmado, libera na hora (true). */
  checarEmail: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DocumentData | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  // Muda quando a conta é relida (ex.: e-mail confirmado), para a tela mostrar o estado novo.
  const [, setVersao] = useState(0);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setIsAdmin(false);
        setLoading(false);
      }
    });
  }, []);

  const refreshMe = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const me = await api<{ admin: boolean }>('/api/me');
      setIsAdmin(!!me.admin);
    } catch {
      /* servidor indisponível: mantém permissões do documento */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshMe();
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        setProfile(data);
        if (data?.admin === true) setIsAdmin(true);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user, refreshMe]);

  const checarEmail = useCallback(async () => {
    if (!auth.currentUser) return false;
    const ok = await atualizarContaConfirmada().catch(() => false);
    setVersao((v) => v + 1);
    if (ok) await refreshMe();
    return ok;
  }, [refreshMe]);

  // Quem confirmou o e-mail em outra aba ou no app de e-mail e voltou: o site reconhece sozinho.
  useEffect(() => {
    if (!user || user.emailVerified) return;
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void checarEmail();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
    };
  }, [user, checarEmail]);

  const logout = async () => {
    try {
      await auth.signOut();
    } catch (e) {
      console.error('Erro ao sair:', e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, isAdmin, loading, logout, refreshMe, checarEmail }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
