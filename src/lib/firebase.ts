import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// A configuração web do Firebase é pública por natureza; a proteção real está
// nas regras do Firestore (firestore.rules) e nas rotas do servidor (/api).
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
auth.languageCode = 'pt-BR';

/**
 * Envia o e-mail de confirmação com o botão "Continuar" que volta para o site
 * (/?email-confirmado=1). Sem isso, a página do Firebase termina sem caminho de volta.
 * Se o domínio ainda não estiver autorizado no Firebase, envia o e-mail simples (nunca deixa de enviar).
 */
export async function enviarConfirmacaoEmail(user: User): Promise<void> {
  try {
    await sendEmailVerification(user, { url: `${window.location.origin}/?email-confirmado=1`, handleCodeInApp: false });
  } catch (e: any) {
    if (String(e?.code || '').includes('continue-uri') || String(e?.code || '').includes('unauthorized-domain')) {
      await sendEmailVerification(user);
      return;
    }
    throw e;
  }
}

/** Relê a conta no Firebase e renova a sessão: depois de confirmar o e-mail, o site passa a reconhecer na hora. */
export async function atualizarContaConfirmada(): Promise<boolean> {
  const u = auth.currentUser;
  if (!u) return false;
  await u.reload();
  if (auth.currentUser?.emailVerified) {
    await auth.currentUser.getIdToken(true);
    return true;
  }
  return false;
}

export {
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
};
