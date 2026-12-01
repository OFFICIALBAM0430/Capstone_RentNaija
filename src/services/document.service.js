
const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const ApiError = require("../utils/ApiError");

const uploadPrivateDocument = async (file, userId) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, "A valid document file is required.");
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `rentnaija/private-verification/${userId}`,
        resource_type: "raw",
        type: "authenticated",
        access_mode: "authenticated",
        use_filename: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error) {
          return reject(
            new ApiError(502, "Unable to securely upload the document.")
          );
        }

        if (!result || !result.public_id) {
          return reject(
            new ApiError(502, "Document upload did not return a valid reference.")
          );
        }

      
        resolve({
          document_reference: result.public_id,
          resource_type: result.resource_type,
          format: result.format,
        });
      }
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

module.exports = { uploadPrivateDocument };
