
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const documentService = require("../services/document.service");

const uploadIdentityDocument = asyncHandler(async (req, res) => {
  const result = await documentService.uploadPrivateDocument(
    req.file,
    req.user.id
  );

  return res
    .status(201)
    .json(
      ApiResponse(
        201,
        "Identity document uploaded securely.",
        result
      )
    );
});

module.exports = { uploadIdentityDocument };
