const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/duplicate-photo-review.service");

const list = asyncHandler(async (req, res) => {
  const result = await service.listDuplicatePhotoFlags(req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Duplicate photo review queue retrieved successfully.", result));
});

const get = asyncHandler(async (req, res) => {
  const result = await service.getDuplicatePhotoFlag(req.params.id);
  res.status(200).json(ApiResponse(200, "Duplicate photo review details retrieved successfully.", result));
});

const review = asyncHandler(async (req, res) => {
  const result = await service.reviewDuplicatePhotoFlag(
    req.params.id, req.user.id, req.validated?.body || req.body
  );
  res.status(200).json(ApiResponse(200, "Duplicate photo review decision saved successfully.", result));
});

module.exports = { list, get, review };
