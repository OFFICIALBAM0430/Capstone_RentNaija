const express = require("express");
const controller = require("../controllers/saved-property.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeRoles = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const {
  savePropertySchema,
  savedPropertyIdSchema,
} = require("../validators/saved-property.validator");

const router = express.Router();
router.use(authenticate, authorizeRoles("seeker"));
router.get("/", controller.listMine);
router.post("/", validate(savePropertySchema), controller.save);
router.delete("/:propertyId", validate(savedPropertyIdSchema, "params"), controller.remove);

module.exports = router;
