const express = require("express");
const controller = require("../controllers/property.controller");
const authenticate = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const {
  createPropertySchema,
  updatePropertySchema,
  propertySearchSchema,
  updatePropertyStatusSchema,
  propertyIdSchema,
} = require("../validators/property.validator");

const router = express.Router();
router.get("/", validate(propertySearchSchema, "query"), controller.listProperties);
router.get("/mine", authenticate, controller.listMyProperties);
router.get("/:id", validate(propertyIdSchema, "params"), controller.getProperty);
router.post("/", authenticate, validate(createPropertySchema), controller.createProperty);
router.patch("/:id", authenticate, validate(propertyIdSchema, "params"), validate(updatePropertySchema), controller.updateProperty);
router.patch("/:id/status", authenticate, validate(propertyIdSchema, "params"), validate(updatePropertyStatusSchema), controller.updatePropertyStatus);
router.delete("/:id", authenticate, validate(propertyIdSchema, "params"), controller.deleteProperty);
module.exports = router;
