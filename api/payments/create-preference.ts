import { MercadoPagoConfig, Preference } from "mercadopago";

const client = new MercadoPagoConfig({
  accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN!,
});

const PACKAGES: any = {
  free: {
    title: "PLANO FREE",
    price: 0,
  },

  turbo: {
    title: "PLANO TURBO",
    price: 39,
  },

  vip: {
    title: "PLANO VIP",
    price: 45,
  },

  elite_seo: {
    title: "PLANO ELITE SEO",
    price: 52,
  },
};

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== "POST") {
      return res.status(405).json({
        error: "Método não permitido",
      });
    }

    const { packageId, userId } = req.body;

    const pkg = PACKAGES[packageId];

    if (!pkg) {
      return res.status(400).json({
        error: "Pacote inválido",
      });
    }

    // FREE não gera checkout
    if (packageId === "free") {
      return res.status(200).json({
        free: true,
        message: "Plano FREE ativado",
      });
    }

    const preference = new Preference(client);

    const response = await preference.create({
      body: {
        items: [
          {
            id: packageId,
            title: pkg.title,
            quantity: 1,
            currency_id: "BRL",
            unit_price: pkg.price,
          },
        ],

        external_reference: userId,

        back_urls: {
          success: "https://www.musaprive.net/",
          failure: "https://www.musaprive.net/",
          pending: "https://www.musaprive.net/",
        },

        auto_return: "approved",
      },
    });

    return res.status(200).json({
      id: response.id,
      init_point: response.init_point,
    });

  } catch (error: any) {

    console.error(error);

    return res.status(500).json({
      error: error.message,
    });
  }
}