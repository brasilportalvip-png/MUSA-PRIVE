import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Método não permitido' });
    }

    const { file } = req.body;

    if (!file) {
      return res.status(400).json({ error: 'Arquivo não enviado' });
    }

    const uploadResponse = await cloudinary.uploader.upload(file, {
      folder: 'musa-prive',
      resource_type: 'auto',
    });

    return res.status(200).json({
      url: uploadResponse.secure_url,
    });
  } catch (error: any) {
    console.error(error);

    return res.status(500).json({
      error: error.message,
    });
  }
}