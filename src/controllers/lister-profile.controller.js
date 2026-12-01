const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/lister-profile.service");

const createMyProfile = asyncHandler(async (req, res) => {
  const profile = await service.createProfile(req.user, req.validated?.body || req.body);
  res.status(201).json(ApiResponse(201, "Lister profile submitted for approval.", profile));
});
const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await service.getOwnProfile(req.user);
  res.status(200).json(ApiResponse(200, "Lister profile retrieved successfully.", profile));
});
const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await service.updateProfile(req.user, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Lister profile updated and submitted for approval.", profile));
});
const getPublicProfile = asyncHandler(async (req, res) => {
  const profile = await service.getPublicProfile(req.params.id);
  res.status(200).json(ApiResponse(200, "Lister profile retrieved successfully.", profile));
});
const listForAdmin = asyncHandler(async (req, res) => {
  const result = await service.listForAdmin(req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Lister profiles retrieved successfully.", result));
});
const reviewForAdmin = asyncHandler(async (req, res) => {
  const result = await service.reviewProfile(req.params.id, req.user.id, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Lister profile reviewed successfully.", result));
});
module.exports = { createMyProfile, getMyProfile, updateMyProfile, getPublicProfile, listForAdmin, reviewForAdmin };
