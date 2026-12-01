const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const adminService = require("../services/admin.service");

const listVerificationRequests = asyncHandler(async (req, res) => {
  const filters = req.validated?.query || req.query;

  const result = await adminService.listVerificationRequests(filters);

  return res.status(200).json(
    ApiResponse(200, "Verification requests retrieved successfully.", result)
  );
});

const getVerificationRequest = asyncHandler(async (req, res) => {
  const request = await adminService.getVerificationRequest(req.params.id);

  return res.status(200).json(
    ApiResponse(200, "Verification request retrieved successfully.", request)
  );
});

const reviewVerificationRequest = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;

  const result = await adminService.reviewVerificationRequest(
    req.params.id,
    req.user.id,
    data
  );

  return res.status(200).json(
    ApiResponse(200, "Verification request reviewed successfully.", result)
  );
});

module.exports = {
  listVerificationRequests,
  getVerificationRequest,
  reviewVerificationRequest,
};
