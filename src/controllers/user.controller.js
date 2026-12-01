
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const userService = require("../services/user.service");
const verificationService = require("../services/verification.service");

const getMyProfile = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user.id);

  return res
    .status(200)
    .json(ApiResponse(200, "Profile retrieved successfully.", user));
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;

  const updatedUser = await userService.updateUserProfile(
    req.user.id,
    data
  );

  return res
    .status(200)
    .json(ApiResponse(200, "Profile updated successfully.", updatedUser));
});

const submitVerification = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;

  const request = await verificationService.submitVerificationRequest(
    req.user.id,
    data
  );

  return res
    .status(201)
    .json(ApiResponse(201, "Verification request submitted successfully.", request));
});

const getVerificationStatus = asyncHandler(async (req, res) => {
  const status = await verificationService.getVerificationStatus(req.user.id);

  return res
    .status(200)
    .json(ApiResponse(200, "Verification status retrieved successfully.", status));
});

module.exports = {
  getMyProfile,
  updateMyProfile,
  submitVerification,
  getVerificationStatus,
};
