const express = require("express");
const termsController = require("../controllers/terms.controller");
const authenticate = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/current", termsController.getCurrent);
router.get("/acceptance", authenticate, termsController.getMyStatus);
router.post("/acceptance", authenticate, termsController.acceptCurrent);

module.exports = router;
