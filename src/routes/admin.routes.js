const express = require("express");

const adminController = require("../controllers/admin.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeRoles = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");

const {
  reviewVerificationSchema,
  listVerificationSchema,
} = require("../validators/admin.validator");
const adminDocumentController = require("../controllers/admin-document.controller");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("admin"));
router.get(
  "/verification-requests/:id/documents/:purpose",
  adminDocumentController.getVerificationDocument
);

router.get(
  "/verification-requests",
  validate(listVerificationSchema, "query"),
  adminController.listVerificationRequests
);

router.get(
  "/verification-requests/:id",
  adminController.getVerificationRequest
);

router.patch(
  "/verification-requests/:id",
  validate(reviewVerificationSchema),
  adminController.reviewVerificationRequest
);

module.exports = router;
