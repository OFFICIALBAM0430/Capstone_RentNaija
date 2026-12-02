const multer = require("multer");

const storage = multer.memoryStorage();
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 10;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    const error = new Error("Only JPEG, PNG, and WebP images are allowed.");
    error.statusCode = 400;
    return cb(error);
  }
  cb(null, true);
};

const hasValidImageSignature = (file) => {
  const b = file.buffer;
  if (!b || b.length < 12) return false;
  if (file.mimetype === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (file.mimetype === "image/png") return b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (file.mimetype === "image/webp") return b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
  return false;
};

const uploadPropertyImages = (req, res, next) => {
  multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES } })
    .array("images", MAX_FILES)(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        error.statusCode = 400;
        error.message = error.code === "LIMIT_FILE_SIZE"
          ? "Each image must not exceed 5 MB."
          : error.code === "LIMIT_FILE_COUNT"
            ? "You can upload a maximum of 10 images."
            : error.message;
        return next(error);
      }
      if (error) return next(error);
      if (!req.files || req.files.length === 0) {
        const missing = new Error('At least one image is required in the "images" field.');
        missing.statusCode = 400;
        return next(missing);
      }
      const invalid = req.files.find((file) => !hasValidImageSignature(file));
      if (invalid) {
        const badFile = new Error("One or more files are not valid JPEG, PNG, or WebP images.");
        badFile.statusCode = 400;
        return next(badFile);
      }
      next();
    });
};

module.exports = { uploadPropertyImages, MAX_FILE_SIZE, MAX_FILES, ALLOWED_MIME_TYPES };