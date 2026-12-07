const express = require("express");
const adminController = require("../controllers/admin.controller");
const listerProfileController = require("../controllers/lister-profile.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeRoles = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const { reviewVerificationSchema, listVerificationSchema, verifyAccountSchema, adminUserIdSchema } = require("../validators/admin.validator");
const { reviewListerProfileSchema, listerProfileIdSchema, listListerProfilesSchema } = require("../validators/lister-profile.validator");
const adminDocumentController = require("../controllers/admin-document.controller");
const reportController = require("../controllers/report.controller");
const { reportIdSchema, reportListSchema, reviewReportSchema } = require("../validators/report.validator");
const duplicatePhotoReviewController = require("../controllers/duplicate-photo-review.controller");
const {
  duplicatePhotoFlagIdSchema,
  duplicatePhotoFlagListSchema,
  reviewDuplicatePhotoFlagSchema,
} = require("../validators/duplicate-photo-review.validator");

const router = express.Router();
router.use(authenticate);
router.use(authorizeRoles("admin"));

router.patch("/users/:userId/verify", validate(adminUserIdSchema, "params"), validate(verifyAccountSchema), adminController.verifyAccount);
router.get("/verification-requests/:id/documents/:purpose", adminDocumentController.getVerificationDocument);
router.get("/verification-requests", validate(listVerificationSchema, "query"), adminController.listVerificationRequests);
router.get("/verification-requests/:id", adminController.getVerificationRequest);
router.patch("/verification-requests/:id", validate(reviewVerificationSchema), adminController.reviewVerificationRequest);
router.get("/duplicate-photo-flags", validate(duplicatePhotoFlagListSchema, "query"), duplicatePhotoReviewController.list);
router.get("/duplicate-photo-flags/:id", validate(duplicatePhotoFlagIdSchema, "params"), duplicatePhotoReviewController.get);
router.patch("/duplicate-photo-flags/:id", validate(duplicatePhotoFlagIdSchema, "params"), validate(reviewDuplicatePhotoFlagSchema), duplicatePhotoReviewController.review);
router.get("/reports", validate(reportListSchema, "query"), reportController.listForAdmin);
router.get("/reports/:id", validate(reportIdSchema, "params"), reportController.getReportForAdmin);
router.patch("/reports/:id", validate(reportIdSchema, "params"), validate(reviewReportSchema), reportController.review);
router.get("/lister-profiles", validate(listListerProfilesSchema, "query"), listerProfileController.listForAdmin);
router.patch("/lister-profiles/:id", validate(listerProfileIdSchema, "params"), validate(reviewListerProfileSchema), listerProfileController.reviewForAdmin);

module.exports = router;
