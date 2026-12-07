const express = require("express");
const controller = require("../controllers/property.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeRoles = require("../middleware/role.middleware");
const { uploadPropertyImages } = require("../middleware/upload.middleware");
const validate = require("../middleware/validate.middleware");
const {
  createPropertySchema,
  updatePropertySchema,
  propertySearchSchema,
  updatePropertyStatusSchema,
  propertyIdSchema,
  propertyImageParamsSchema,
  propertyAgentParamsSchema,
} = require("../validators/property.validator");

const router = express.Router();
router.get("/", validate(propertySearchSchema, "query"), controller.listProperties);
router.get("/mine", authenticate, controller.listMyProperties);
router.get("/:id", validate(propertyIdSchema, "params"), controller.getProperty);
router.get("/:id/contact", authenticate, authorizeRoles("seeker"), validate(propertyIdSchema, "params"), controller.getPropertyContact);
router.post("/", authenticate, validate(createPropertySchema), controller.createProperty);
router.post("/:id/agents/:agentId/authorization", authenticate, validate(propertyAgentParamsSchema, "params"), controller.authorizeAgent);
router.delete("/:id/agents/:agentId/authorization", authenticate, validate(propertyAgentParamsSchema, "params"), controller.revokeAgent);
router.post("/:id/images", authenticate, validate(propertyIdSchema, "params"), uploadPropertyImages, controller.uploadPropertyImages);
router.delete("/:id/images/:imageId", authenticate, validate(propertyImageParamsSchema, "params"), controller.deletePropertyImage);
router.patch("/:id", authenticate, validate(propertyIdSchema, "params"), validate(updatePropertySchema), controller.updateProperty);
router.patch("/:id/status", authenticate, validate(propertyIdSchema, "params"), validate(updatePropertyStatusSchema), controller.updatePropertyStatus);
router.post("/:id/confirm-availability", authenticate, validate(propertyIdSchema, "params"), controller.confirmAvailability);
router.delete("/:id", authenticate, validate(propertyIdSchema, "params"), controller.deleteProperty);
module.exports = router;