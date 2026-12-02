const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/seeker-request.service");

const createSeekerRequest = asyncHandler(async (req, res) => {
  const result = await service.createSeekerRequest(req.user, req.validated?.body || req.body);
  res.status(201).json(ApiResponse(201, "Accommodation request published successfully.", result));
});
const listMySeekerRequests = asyncHandler(async (req, res) => {
  const result = await service.listMySeekerRequests(req.user.id, req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Your accommodation requests retrieved successfully.", result));
});
const listSeekerRequests = asyncHandler(async (req, res) => {
  const result = await service.listSeekerRequests(req.user, req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Accommodation requests retrieved successfully.", result));
});
const getSeekerRequest = asyncHandler(async (req, res) => {
  const result = await service.getSeekerRequest(req.params.id, req.user);
  res.status(200).json(ApiResponse(200, "Accommodation request retrieved successfully.", result));
});
const updateMySeekerRequest = asyncHandler(async (req, res) => {
  const result = await service.updateMySeekerRequest(req.params.id, req.user.id, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Accommodation request updated successfully.", result));
});
const updateMySeekerRequestStatus = asyncHandler(async (req, res) => {
  const result = await service.updateMySeekerRequestStatus(req.params.id, req.user.id, (req.validated?.body || req.body).status);
  res.status(200).json(ApiResponse(200, "Accommodation request status updated successfully.", result));
});
module.exports = { createSeekerRequest, listMySeekerRequests, listSeekerRequests, getSeekerRequest, updateMySeekerRequest, updateMySeekerRequestStatus };
