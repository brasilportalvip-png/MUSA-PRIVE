import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import admin from "firebase-admin";
import cors from "cors";
import { v2 as cloudinary } from "cloudinary";
dotenv.config();
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Initialize Firebase Admin
let db: admin.firestore.Firestore;
try {
  if (!admin.apps.length) {
    if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
      console.log("Firebase Admin initialized with service account");
    } else {
      admin.initializeApp();
      console.log("Firebase Admin initialized with default credentials");
    }
  }
} catch (err) {
  console.error("Firebase Admin initialization error:", err);
}

// Access firestore lazily or handle missing app
const getDb = () => {
  try {
    return admin.firestore();
  } catch (err) {
    console.error("Failed to get Firestore instance:", err);
    throw err;
  }
};

// Initialize Mercado Pago dynamically
let mpClient: MercadoPagoConfig | null = null;

async function getMpClient() {
  if (mpClient) return mpClient;
  
  // Try to get from Firestore first (stored via OAuth)
  try {
    const configDoc = await admin.firestore().collection("config").doc("mercadopago").get();
    if (configDoc.exists) {
      const data = configDoc.data();
      if (data?.access_token) {
        console.log("[MP] Using access token from Firestore");
        mpClient = new MercadoPagoConfig({ accessToken: data.access_token });
        return mpClient;
      }
    }
  } catch (err) {
    console.error("[MP] Error loading token from Firestore:", err);
  }

  // Fallback to Env
  if (process.env.MERCADO_PAGO_ACCESS_TOKEN) {
    console.log("[MP] Using access token from ENV");
    mpClient = new MercadoPagoConfig({ accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN });
    return mpClient;
  }

  return null;
}

const PACKAGES = {
  silver: { title: "PLANO PRATA", price: 49, credits: 100 },
  gold: { title: "PLANO OURO", price: 120, credits: 300 },
  turbo: { title: "VIP TURBO", price: 80, credits: 200 },
  diamante: { title: "VIP DIAMANTE", price: 199, credits: 500 },
  diamante_plus: { title: "VIP DIAMANTE PLUS", price: 299, credits: 1000 },
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  console.log(`Starting server in ${process.env.NODE_ENV || 'development'} mode`);

  // --- EXTREME CORS (TOP LEVEL) ---
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-Musa-Api-Version');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.setHeader('X-Musa-Api-Version', 'v17');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // Basic configuration
  app.set('trust proxy', true);
  app.use(express.json());

  // Log all API requests
  app.use((req, res, next) => {
    if (req.url.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.url} | Origin: ${req.get('origin')}`);
    }
    next();
  });

  // --- API ROUTER ---
  const api = express.Router();

api.post("/upload", async (req, res) => {
  try {
    const { file } = req.body;

    if (!file) {
      return res.status(400).json({
        error: "Arquivo não enviado"
      });
    }

    const result = await cloudinary.uploader.upload(file, {
      folder: "musa-prive",
      resource_type: "auto",
    });

    return res.json({
      url: result.secure_url
    });

  } catch (error: any) {
    console.error(error);

    return res.status(500).json({
      error: error.message
    });
  }
});

// Version/Ping test
api.get(["/ping", "/ping/"], async (req, res) => {

  const activeClient = await getMpClient();
    res.json({ 
      status: "pong", 
      version: "v17",
      mercadopago: activeClient ? "connected" : "disconnected",
      origin: req.get('origin'),
      host: req.get('host'),
      serverTime: new Date().toISOString()
    });
  });

  // Mercado Pago OAuth URL
  api.get(["/auth/mercadopago/url", "/auth/mercadopago/url/"], (req, res) => {
    const clientId = process.env.MERCADO_PAGO_CLIENT_ID;
    if (!clientId) return res.status(500).json({ error: "CLI_ID_MISSING" });
    
    // Auto-detect host for redirect
    const host = req.get('host') || 'www.musaprive.net';
    const protocol = 'https';
    const redirectUri = `${protocol}://${host}/api/auth/mercadopago/callback`;
    
    const authUrl = `https://auth.mercadopago.com.br/authorization?client_id=${clientId}&response_type=code&platform_id=mp&redirect_uri=${encodeURIComponent(redirectUri)}`;
    res.json({ url: authUrl });
  });

  // Mercado Pago OAuth Callback
  api.get(["/auth/mercadopago/callback", "/auth/mercadopago/callback/"], async (req, res) => {
    const { code } = req.query;
    if (!code) return res.status(400).send("No code provided");

    const clientId = process.env.MERCADO_PAGO_CLIENT_ID;
    const clientSecret = process.env.MERCADO_PAGO_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.status(500).send("MP Configuration missing");

    try {
      const host = req.get('host') || 'www.musaprive.net';
      const protocol = 'https';
      const redirectUri = `${protocol}://${host}/api/auth/mercadopago/callback`;

      const response = await fetch('https://api.mercadopago.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        })
      });

      const data = await response.json();
      if (data.access_token) {
        await getDb().collection("config").doc("mercadopago").set({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          user_id: data.user_id,
          public_key: data.public_key,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        mpClient = null; // Reset singleton
        
        res.send(`
          <html>
            <body style="background:#000;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;text-align:center;">
              <div>
                <h1 style="color:#FF1493;">Conectado!</h1>
                <p>Integração realizada com sucesso.</p>
                <script>
                  if(window.opener){
                    window.opener.postMessage({type:'MP_AUTH_SUCCESS'},'*');
                    setTimeout(()=>window.close(), 2000);
                  } else {
                    window.location.href = '/dashboard';
                  }
                </script>
              </div>
            </body>
          </html>
        `);
      } else {
        res.status(500).send("Login falhou: " + JSON.stringify(data));
      }
    } catch (error: any) {
      res.status(500).send("Erro fatal: " + error.message);
    }
  });

  // Location / Geodata
  api.get(["/location", "/location/"], async (req, res) => {
    try {
      const response = await fetch('https://ip-api.com/json');
      const data = await response.json();
      res.json(data);
    } catch (e) {
      res.json({ status: "success", city: "São Paulo", region: "SP", country: "Brazil" });
    }
  });

  // Payment Preference
  api.post(["/payments/create-preference", "/payments/create-preference/"], async (req, res) => {
    try {
      const { packageId, userId } = req.body;
      const pkg = (PACKAGES as any)[packageId];
      if (!pkg || !userId) return res.status(400).json({ error: "Dados incompletos" });

      const activeClient = await getMpClient();
      if (activeClient) {
        const preference = new Preference(activeClient);
        const host = req.get('host') || 'www.musaprive.net';
        const baseUrl = host.includes('musaprive.net') ? 'https://www.musaprive.net' : `https://${host}`;
        const redirectUrl = `${baseUrl}/dashboard?payment=success&userId=${userId}`;

        const response = await preference.create({
          body: {
            items: [{ id: packageId, title: pkg.title, quantity: 1, currency_id: "BRL", unit_price: pkg.price }],
            external_reference: userId,
            metadata: { userId, credits: pkg.credits, packageId },
            back_urls: { success: redirectUrl, failure: baseUrl, pending: baseUrl },
            auto_return: "approved",
            notification_url: `${baseUrl}/api/mercadopago-webhook`,
          },
        });
        return res.json({ id: response.id, init_point: response.init_point });
      }
      // Fallback response for dev/no config
      res.json({ id: "mock_" + Date.now(), init_point: `/dashboard?payment=mock&userId=${userId}` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Webhook
  api.post(["/mercadopago-webhook", "/mercadopago-webhook/"], async (req, res) => {
    try {
      const activeClient = await getMpClient();
      const paymentId = req.query?.["data.id"] || req.body?.data?.id || null;
      if (!paymentId || !activeClient) return res.status(200).send("Webhook Ignored");

      const paymentApi = new Payment(activeClient);
      const payment = await paymentApi.get({ id: paymentId });
      
      if (payment.status === "approved") {
        const metadata: any = payment.metadata || {};
        const userId = metadata.user_id || metadata.userId;
        const credits = Number(metadata.credits || 0);

        if (userId && credits) {
          await getDb().collection("users").doc(userId).set({
            credits: admin.firestore.FieldValue.increment(credits),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          }, { merge: true });
        }
      }
      res.status(200).send("OK");
    } catch (error: any) {
      res.status(500).send("Error");
    }
  });

  // Healthz
  app.get("/healthz", (req, res) => res.status(200).send("OK-V17"));

  // Mount API at /api
  app.use("/api", api);



  // --- EXTREME CORS (TOP LEVEL AFTER MOUNT) ---
  
  // --- VITE / STATIC CONTENT ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    
    // Serve static files with CORS headers as a safety measure
    app.use(express.static(distPath, {
      setHeaders: (res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
    }));
    
    // Catch-all for SPA
    app.get('*', (req, res, next) => {
      // Don't capture /api in the SPA catch-all
      if (req.path.startsWith('/api/')) {
        console.warn(`[404 NOT FOUND] ${req.method} ${req.path} | This path did not match any routes.`);
        return res.status(404).json({ 
          error: "API path not found", 
          path: req.path,
          method: req.method,
          serverVersion: "v17"
        });
      }
      
      console.log(`[SPA Fallback] Routing ${req.url} to index.html`);
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
