const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const ApiError = require("../utils/ApiError");

const uploadPrivateDocument = async (file, userId, purpose) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, "A valid document file is required.");
  }

  if (!["identity", "authority"].includes(purpose)) {
    throw new ApiError(400, "Invalid document purpose.");
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `rentnaija/private-verification/${userId}/${purpose}`,
        resource_type: "raw",
        type: "authenticated",
        access_mode: "authenticated",
        use_filename: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error || !result?.public_id || !result?.format) {
          return reject(
            new ApiError(502, "Unable to upload the private document.")
          );
        }

        resolve({
          document_reference: result.public_id,
          document_format: result.format.toLowerCase(),
          purpose,
        });
      }
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

const generateAdminDocumentUrl = (publicId, format) => {
  if (!publicId || !format) {
    throw new ApiError(404, "Document reference is unavailable.");
  }

  return cloudinary.utils.private_download_url(
    publicId,
    format,
    {
      resource_type: "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 60,
      attachment: true,
    }
  );
};

module.exports = {
  uploadPrivateDocument,
  generateAdminDocumentUrl,
};
