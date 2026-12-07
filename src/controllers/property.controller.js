const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const propertyService = require("../services/property.service");
const propertyImageService = require("../services/property-image.service");
const propertyAuthorizationService = require("../services/property-authorization.service");

const listProperties = asyncHandler(async (req, res) => {
  const result = await propertyService.listProperties(req.validated?.query || req.query);
  res.status(200).json(ApiResponse(200, "Properties retrieved successfully.", result));
});
const listMyProperties = asyncHandler(async (req, res) => {
  const properties = await propertyService.listMyProperties(req.user);
  res.status(200).json(ApiResponse(200, "Your property listings retrieved successfully.", properties));
});
const getProperty = asyncHandler(async (req, res) => {
  const property = await propertyService.getProperty(req.params.id);
  res.status(200).json(ApiResponse(200, "Property retrieved successfully.", property));
});
const getPropertyContact = asyncHandler(async (req, res) => {
  const contact = await propertyService.getPropertyContact(req.params.id, req.user);
  res.status(200).json(ApiResponse(200, "Advertiser contact retrieved successfully.", contact));
});
const createProperty = asyncHandler(async (req, res) => {
  const property = await propertyService.createProperty(req.user, req.validated?.body || req.body);
  res.status(201).json(ApiResponse(201, "Property listing created as draft.", property));
});
const authorizeAgent = asyncHandler(async (req, res) => {
  const result = await propertyAuthorizationService.authorizeAgent(req.params.id, req.user, req.params.agentId);
  res.status(200).json(ApiResponse(200, "Agent authorised to manage this property.", result));
});
const revokeAgent = asyncHandler(async (req, res) => {
  const result = await propertyAuthorizationService.revokeAgent(req.params.id, req.user, req.params.agentId);
  res.status(200).json(ApiResponse(200, "Agent authorisation revoked.", result));
});
const uploadPropertyImages = asyncHandler(async (req, res) => {
  const images = await propertyImageService.uploadPropertyImages(req.params.id, req.user, req.files);
  res.status(201).json(ApiResponse(201, "Property photos uploaded successfully.", images));
});
const deletePropertyImage = asyncHandler(async (req, res) => {
  const result = await propertyImageService.deletePropertyImage(
    req.params.id, req.params.imageId, req.user
  );
  res.status(200).json(ApiResponse(200, "Property photo deleted successfully.", result));
});
const updateProperty = asyncHandler(async (req, res) => {
  const property = await propertyService.updateProperty(req.params.id, req.user, req.validated?.body || req.body);
  res.status(200).json(ApiResponse(200, "Property listing updated successfully.", property));
});
const updatePropertyStatus = asyncHandler(async (req, res) => {
  const property = await propertyService.updatePropertyStatus(req.params.id, req.user, (req.validated?.body || req.body).status);
  res.status(200).json(ApiResponse(200, "Property listing status updated.", property));
});
const confirmAvailability = asyncHandler(async (req, res) => {
  const property = await propertyService.confirmAvailability(req.params.id, req.user);
  res.status(200).json(ApiResponse(200, "Property availability confirmed for 30 days.", property));
});
const deleteProperty = asyncHandler(async (req, res) => {
  await propertyService.deleteProperty(req.params.id, req.user);
  res.status(200).json(ApiResponse(200, "Property listing deactivated successfully.", null));
});
module.exports = { listProperties, listMyProperties, getProperty, getPropertyContact, createProperty, authorizeAgent, revokeAgent, uploadPropertyImages, deletePropertyImage, updateProperty, updatePropertyStatus, confirmAvailability, deleteProperty };