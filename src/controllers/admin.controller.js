const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const adminService = require("../services/admin.service");

const listVerificationRequests = asyncHandler(async (req, res) => {
  const result = await adminService.listVerificationRequests(req.validated?.query || req.query);
  return res.status(200).json(ApiResponse(200, "Verification requests retrieved successfully.", result));
});
const getVerificationRequest = asyncHandler(async (req, res) => {
  const request = await adminService.getVerificationRequest(req.params.id);
  return res.status(200).json(ApiResponse(200, "Verification request retrieved successfully.", request));
});
const reviewVerificationRequest = asyncHandler(async (req, res) => {
  const result = await adminService.reviewVerificationRequest(req.params.id, req.user.id, req.validated?.body || req.body);
  return res.status(200).json(ApiResponse(200, "Verification request reviewed successfully.", result));
});
const verifyAccount = asyncHandler(async (req, res) => {
  const result = await adminService.verifyAccountAsAdmin(req.params.userId, req.user.id, req.validated?.body || req.body);
  return res.status(200).json(ApiResponse(200, "User account verified by administrator.", result));
});

module.exports = { listVerificationRequests, getVerificationRequest, reviewVerificationRequest, verifyAccount };
