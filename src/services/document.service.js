const { Readable } = require("stream");
const { randomUUID } = require("crypto");
const cloudinary = require("../config/cloudinary");
const ApiError = require("../utils/ApiError");

const DOCUMENT_FORMATS = {
  "image/jpeg": {
    extension: "jpg",
    matches: (buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    matches: (buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      ),
  },
  "application/pdf": {
    extension: "pdf",
    matches: (buffer) =>
      buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-",
  },
};

const uploadPrivateDocument = async (file, userId, purpose) => {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, "A valid document file is required.");
  }

  if (!["identity", "authority"].includes(purpose)) {
    throw new ApiError(400, "Invalid document purpose.");
  }

  const documentFormat = DOCUMENT_FORMATS[file.mimetype];
  if (!documentFormat || !documentFormat.matches(file.buffer)) {
    throw new ApiError(400, "The uploaded document is not a valid supported file.");
  }

  const folder = `rentnaija/private-verification/${userId}/${purpose}`;
  const publicId = `${randomUUID()}.${documentFormat.extension}`;

  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (cause) => {
      if (settled) return;
      settled = true;

      console.error("Cloudinary private document upload failed:", {
        name: cause?.name || "UploadError",
        message: cause?.message || "Unknown Cloudinary upload error",
        http_code: cause?.http_code || cause?.statusCode || null,
      });

      reject(new ApiError(502, "Unable to upload the private document. Please try again."));
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "raw",
        type: "authenticated",
        overwrite: false,
      },
      (error, result) => {
        if (error) return fail(error);
        if (!result?.public_id) {
          return fail(new Error("Cloudinary returned an incomplete upload result."));
        }

        if (settled) return;
        settled = true;
        resolve({
          document_reference: result.public_id,
          document_format: (result.format || documentFormat.extension).toLowerCase(),
          purpose,
        });
      }
    );

    const source = Readable.from(file.buffer);
    source.on("error", fail);
    uploadStream.on("error", fail);
    source.pipe(uploadStream);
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
