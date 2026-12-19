const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const service = require("../services/saved-property.service");

const listMine = asyncHandler(async (req, res) => {
  const result = await service.listSavedProperties(req.user.id);
  res.status(200).json(ApiResponse(200, "Saved properties retrieved successfully.", result));
});

const save = asyncHandler(async (req, res) => {
  const result = await service.saveProperty(
    req.user.id,
    (req.validated?.body || req.body).property_id
  );
  res.status(201).json(ApiResponse(201, "Property saved successfully.", result));
});

const remove = asyncHandler(async (req, res) => {
  const result = await service.removeSavedProperty(req.user.id, req.params.propertyId);
  res.status(200).json(ApiResponse(200, "Saved property removed successfully.", result));
});

module.exports = { listMine, save, remove };
