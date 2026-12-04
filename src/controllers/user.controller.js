const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const userService = require("../services/user.service");
const userBlockService = require("../services/user-block.service");
const verificationService = require("../services/verification.service");

const getMyProfile = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user.id);
  return res.status(200).json(ApiResponse(200, "Profile retrieved successfully.", user));
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  const updatedUser = await userService.updateUserProfile(req.user.id, data);
  return res.status(200).json(ApiResponse(200, "Profile updated successfully.", updatedUser));
});

const submitVerification = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  const request = await verificationService.submitVerificationRequest(req.user.id, data);
  return res.status(201).json(ApiResponse(201, "Verification request submitted successfully.", request));
});

const getVerificationStatus = asyncHandler(async (req, res) => {
  const status = await verificationService.getVerificationStatus(req.user.id);
  return res.status(200).json(ApiResponse(200, "Verification status retrieved successfully.", status));
});

const blockUser = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  const result = await userBlockService.blockUser(req.user.id, data.blocked_user_id);
  return res.status(201).json(ApiResponse(201, "User blocked successfully.", result));
});

const listBlockedUsers = asyncHandler(async (req, res) => {
  const result = await userBlockService.listBlockedUsers(req.user.id);
  return res.status(200).json(ApiResponse(200, "Blocked users retrieved successfully.", result));
});

const unblockUser = asyncHandler(async (req, res) => {
  const result = await userBlockService.unblockUser(req.user.id, req.params.userId);
  return res.status(200).json(ApiResponse(200, "User unblocked successfully.", result));
});

module.exports = {
  getMyProfile,
  updateMyProfile,
  submitVerification,
  getVerificationStatus,
  blockUser,
  listBlockedUsers,
  unblockUser,
};
