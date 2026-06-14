import { v2 as cloudinary } from "cloudinary";
import streamifier from "streamifier";

// ─── Config ───────────────────────────────────────────────

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// ─── Upload ───────────────────────────────────────────────

/**
 * Upload a buffer to Cloudinary.
 * Returns the secure HTTPS URL.
 */
export function uploadToCloudinary(
  buffer: Buffer,
  folder: string,
  publicId: string,
  mimetype: string = "application/octet-stream",
): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "auto",
        type: "upload",
        access_mode: "public",
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else if (result?.secure_url) {
          resolve(result.secure_url);
        } else {
          reject(new Error("Cloudinary upload returned no URL."));
        }
      },
    );

    streamifier.createReadStream(buffer).pipe(stream);
  });
}
