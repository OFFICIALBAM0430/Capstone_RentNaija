const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/report.service");
const create = asyncHandler(async (req, res) => {
  const result = await service.createReport(req.user, req.validated?.body || req.body);
  res.status(201).json(ApiResponse(201, "Listing report submitted successfully.", result));
});
const listMine = asyncHandler(async (req, res) => {
  const result = await service.listMyReports(req.user.id);
  res.status(200).json(ApiResponse(200, "Your reports retrieved successfully.", result));
});
const listForAdmin = asyncHandler(async (req, res) => {
  const result = await service.listReportsForAdmin(req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Property reports retrieved successfully.", result));
});
const getReportForAdmin = asyncHandler(async (req, res) => {
  const result = await service.getReportForAdmin(req.params.id);
  res.status(200).json(ApiResponse(200, "Property report details retrieved successfully.", result));
});
const review = asyncHandler(async (req, res) => {
  const result = await service.reviewReport(req.params.id, req.user.id, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Property report reviewed successfully.", result));
});
module.exports = { create, listMine, listForAdmin, getReportForAdmin, review };
