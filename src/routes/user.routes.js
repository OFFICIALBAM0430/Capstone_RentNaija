
const express = require("express");

const userController = require("../controllers/user.controller");
const authenticate = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authenticate);

router.get("/me", userController.getMyProfile);
router.patch("/me", userController.updateMyProfile);

router.post("/me/verification", userController.submitVerification);
router.get("/me/verification", userController.getVerificationStatus);

module.exports = router;
