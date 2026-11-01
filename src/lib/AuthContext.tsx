import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, db } from './firebase';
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DocumentData | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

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

  const logout = async () => {
    try {
      await auth.signOut();
    } catch (e) {
      console.error('Erro ao sair:', e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, isAdmin, loading, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
