const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const ApiError = require("../utils/ApiError");

const db = require("../config/database");
const documentService = require("../services/document.service");

const getVerificationDocument = asyncHandler(async (req, res) => {
  const { id, purpose } = req.params;

  if (!["identity", "authority"].includes(purpose)) {
    throw new ApiError(400, "Invalid document purpose.");
  }

  const request = await db("verification_requests")
    .where({ id })
    .first();

  if (!request) {
    throw new ApiError(404, "Verification request not found.");
  }

  const reference =
    purpose === "identity"
      ? request.identity_evidence_reference
      : request.authority_evidence_reference;

  const format =
    purpose === "identity"
      ? request.identity_evidence_format
      : request.authority_evidence_format;

  if (!reference) {
    throw new ApiError(404, "Requested document was not submitted.");
  }

  const downloadUrl = documentService.generateAdminDocumentUrl(
    reference,
    format
  );

  return res.status(200).json(
    ApiResponse(200, "Temporary document access generated.", {
      download_url: downloadUrl,
      expires_in_seconds: 60,
    })
  );
});

module.exports = { getVerificationDocument };
