import * as adminNs from 'firebase-admin';

// Import compatível com ESM (Vercel) e CommonJS (servidor local)
const admin: any = (adminNs as any).default ?? adminNs;

let initError: Error | null = null;

function init() {
  if (admin.apps.length) return;
  try {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (projectId && clientEmail && privateKey) {
      admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
    } else {
      admin.initializeApp();
    }
  } catch (err: any) {
    initError = err;
    console.error('[firebase-admin] falha ao inicializar:', err?.message);
  }
}

export function getAdmin() {
  init();
  if (initError) throw initError;
  return admin;
}

let dbConfigured = false;
export function getDb() {
  const db = getAdmin().firestore();
  if (!dbConfigured) {
    dbConfigured = true;
    // Rede de segurança: um campo vazio (undefined) é ignorado em vez de derrubar a gravação inteira.
    try { db.settings({ ignoreUndefinedProperties: true }); } catch { /* já configurado */ }
  }
  return db;
}

export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;
