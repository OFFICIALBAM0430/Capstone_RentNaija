
const multer = require("multer");
const ApiError = require("../utils/ApiError");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          "Only JPEG, PNG and PDF identity documents are allowed."
        )
      );
    }

    cb(null, true);
  },
});

const uploadIdentityDocument = (req, res, next) => {
  upload.single("document")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return next(
        new ApiError(
          400,
          error.code === "LIMIT_FILE_SIZE"
            ? "Document must not exceed 5 MB."
            : "Only one document can be uploaded at a time."
        )
      );
    }

    if (error) return next(error);

    if (!req.file) {
      return next(new ApiError(400, "Identity document is required."));
    }

    next();
  });
};

module.exports = { uploadIdentityDocument };
