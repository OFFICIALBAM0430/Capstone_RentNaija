const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/enquiry.service");
const create = asyncHandler(async (req, res) => {
  const result = await service.createEnquiry(req.user, req.validated?.body || req.body);
  res.status(201).json(ApiResponse(201, "Property enquiry sent successfully.", result));
});
const listMine = asyncHandler(async (req, res) => {
  const result = await service.listMyEnquiries(req.user);
  res.status(200).json(ApiResponse(200, "Enquiries retrieved successfully.", result));
});
const update = asyncHandler(async (req, res) => {
  const result = await service.updateEnquiry(req.params.id, req.user, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Enquiry updated successfully.", result));
});
module.exports = { create, listMine, update };
