import { MercadoPagoConfig, Payment } from "mercadopago";
import admin from "firebase-admin";

import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";

if (!admin.apps.length) {

  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });

}

const db = admin.firestore();

const client = new MercadoPagoConfig({
  accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN!,
});

export default async function handler(req: any, res: any) {

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método não permitido",
    });
  }

  try {

    console.log("WEBHOOK BODY:", req.body);

const paymentId =
  req.body?.data?.id ||
  req.body?.id ||
  null;

    if (!paymentId) {
      return res.status(200).json({
  success: true,
  message: "Webhook teste recebido",
});
    }

    const payment = new Payment(client);


let paymentData: any;

try {

  paymentData = await payment.get({
    id: paymentId,
  });

} catch (err) {

  console.log("Webhook teste Mercado Pago");

  return res.status(200).json({
    success: true,
    test: true,
  });
}




   

    console.log("PAYMENT DATA:", paymentData);

    if (paymentData.status !== "approved") {
      return res.status(200).json({
        received: true,
        status: paymentData.status,
      });
    }

    const userId = paymentData.external_reference;

    const packageId =
      paymentData.additional_info?.items?.[0]?.id || "free";

    const profilesRef = db.collection("profiles");

    const snapshot = await profilesRef
      .where("userId", "==", userId)
      .get();

    if (snapshot.empty) {

      console.log("Nenhum perfil encontrado");

      return res.status(404).json({
        error: "Perfil não encontrado",
      });
    }

    const profileDoc = snapshot.docs[0];

    let isVip = false;

    if (
      packageId === "turbo" ||
      packageId === "vip" ||
      packageId === "elite_seo"
    ) {
      isVip = true;
    }

    await profileDoc.ref.update({
      plan: packageId,
      planType: packageId,
      vip: isVip,
      isVip: isVip,
      paymentStatus: "approved",
      paymentId: paymentId,
      updatedAt: new Date(),
    });

    console.log("Perfil atualizado com sucesso");

    return res.status(200).json({
      success: true,
    });

  } catch (error: any) {

    console.error(error);

    return res.status(500).json({
      error: error.message,
    });
  }
}