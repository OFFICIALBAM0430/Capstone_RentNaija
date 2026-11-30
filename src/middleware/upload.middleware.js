
const multer = require("multer");

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.mimetype)) {
    const error = new Error(
      "Only JPEG, PNG, and WebP images are allowed."
    );
    error.statusCode = 400;
    return cb(error);
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
});

const uploadPropertyImages = (req, res, next) => {
  upload.array("images", 10)(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      error.statusCode = 400;
      error.message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Each image must not exceed 5 MB."
          : error.code === "LIMIT_FILE_COUNT"
            ? "You can upload a maximum of 10 images."
            : error.message;

      return next(error);
    }

    if (error) return next(error);

    next();
  });
};

module.exports = {
  uploadPropertyImages,
};
