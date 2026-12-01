
const express = require("express");

const userController = require("../controllers/user.controller");
const authenticate = require("../middleware/auth.middleware");
const documentController = require("../controllers/document.controller");
const { uploadIdentityDocument } = require("../middleware/document-upload.middleware");

const validate = require("../middleware/validate.middleware");
const {
  submitVerificationSchema,
  updateProfileSchema,
} = require("../validators/verification.validator");
const documentController = require("../controllers/document.controller");
const {
  uploadIdentityDocument,
} = require("../middleware/document-upload.middleware");



const router = express.Router();

router.use(authenticate);
router.post(
  "/me/verification/document",
  uploadIdentityDocument,
  documentController.uploadIdentityDocument
);

router.get("/me", userController.getMyProfile);
router.patch("/me", userController.updateMyProfile);

router.post("/me/verification", userController.submitVerification);
router.get("/me/verification", userController.getVerificationStatus);
router.post(
  "/me/verification/document",
  uploadIdentityDocument,
  documentController.uploadIdentityDocument
);

router.patch(
  "/me",
  validate(updateProfileSchema),
  userController.updateMyProfile
);

router.post(
  "/me/verification",
  validate(submitVerificationSchema),
  userController.submitVerification
);


module.exports = router;
