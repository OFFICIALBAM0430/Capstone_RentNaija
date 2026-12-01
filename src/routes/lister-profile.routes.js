const express = require("express");
const controller = require("../controllers/lister-profile.controller");
const validate = require("../middleware/validate.middleware");
const { listerProfileIdSchema } = require("../validators/lister-profile.validator");

const router = express.Router();
router.get("/:id", validate(listerProfileIdSchema, "params"), controller.getPublicProfile);
module.exports = router;
