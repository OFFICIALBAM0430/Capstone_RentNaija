const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const ApiError = require("../utils/ApiError");
const documentService = require("../services/document.service");

const uploadIdentityDocument = asyncHandler(async (req, res) => {
  const purpose = req.body.purpose;

  if (!["identity", "authority"].includes(purpose)) {
    throw new ApiError(400, "Document purpose must be identity or authority.");
  }

  const result = await documentService.uploadPrivateDocument(
    req.file,
    req.user.id,
    purpose
  );

  return res.status(201).json(
    ApiResponse(201, "Document uploaded.", result)
  );
});

module.exports = { uploadIdentityDocument };
