import { v2 as cloudinary } from 'cloudinary';

let customStorage = null;

export function setImageStorageForTesting(mock) {
  customStorage = mock;
}

export function isImageStorageConfigured() {
  if (customStorage) return customStorage.isConfigured ? customStorage.isConfigured() : true;
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function ensureConfigured() {
  if (!isImageStorageConfigured()) {
    throw Object.assign(new Error('Logo upload is not configured'), { status: 503 });
  }
  if (!customStorage) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
  }
}

export async function uploadLogo(buffer, restaurantId) {
  ensureConfigured();
  if (customStorage) return customStorage.uploadLogo(buffer, restaurantId);

  const publicId = `${restaurantId}-${Date.now()}`;
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'menuvo/logos',
        public_id: publicId,
        resource_type: 'image',
        transformation: [{ width: 512, height: 512, crop: 'limit' }]
      },
      (error, uploaded) => {
        if (error) return reject(error);
        resolve(uploaded);
      }
    );
    stream.end(buffer);
  });

  return { url: result.secure_url, publicId: result.public_id };
}

export async function deleteImage(publicId) {
  if (!publicId) return;
  if (customStorage) {
    ensureConfigured();
    return customStorage.deleteImage(publicId);
  }
  ensureConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}
