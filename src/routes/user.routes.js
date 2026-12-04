const express = require("express");

const userController = require("../controllers/user.controller");
const listerProfileController = require("../controllers/lister-profile.controller");
const documentController = require("../controllers/document.controller");
const authenticate = require("../middleware/auth.middleware");
const { uploadIdentityDocument } = require("../middleware/document-upload.middleware");
const validate = require("../middleware/validate.middleware");

const {
  submitVerificationSchema,
  updateProfileSchema,
} = require("../validators/verification.validator");
const {
  createListerProfileSchema,
  updateListerProfileSchema,
} = require("../validators/lister-profile.validator");
const {
  userIdSchema,
  createUserBlockSchema,
} = require("../validators/user-block.validator");

const router = express.Router();
router.use(authenticate);

router.get("/me", userController.getMyProfile);
router.patch("/me", validate(updateProfileSchema), userController.updateMyProfile);

router.post("/me/lister-profile", validate(createListerProfileSchema), listerProfileController.createMyProfile);
router.get("/me/lister-profile", listerProfileController.getMyProfile);
router.patch("/me/lister-profile", validate(updateListerProfileSchema), listerProfileController.updateMyProfile);

router.post("/me/verification", validate(submitVerificationSchema), userController.submitVerification);
router.get("/me/verification", userController.getVerificationStatus);
router.post("/me/verification/document", uploadIdentityDocument, documentController.uploadIdentityDocument);

router.post("/blocks", validate(createUserBlockSchema), userController.blockUser);
router.get("/blocks", userController.listBlockedUsers);
router.delete("/blocks/:userId", validate(userIdSchema, "params"), userController.unblockUser);

module.exports = router;
