const express = require("express");
const controller = require("../controllers/seeker-request.controller");
const authenticate = require("../middleware/auth.middleware");
const authorizeRoles = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const {
  createSeekerRequestSchema, updateSeekerRequestSchema, seekerRequestSearchSchema,
  seekerRequestIdSchema, seekerRequestStatusSchema,
} = require("../validators/seeker-request.validator");

const router = express.Router();
router.use(authenticate);
router.post("/", authorizeRoles("seeker"), validate(createSeekerRequestSchema), controller.createSeekerRequest);
router.get("/mine", authorizeRoles("seeker"), validate(seekerRequestSearchSchema, "query"), controller.listMySeekerRequests);
router.get("/", authorizeRoles("landlord", "agent", "admin"), validate(seekerRequestSearchSchema, "query"), controller.listSeekerRequests);
router.get("/:id", authorizeRoles("seeker", "landlord", "agent", "admin"), validate(seekerRequestIdSchema, "params"), controller.getSeekerRequest);
router.patch("/:id", authorizeRoles("seeker"), validate(seekerRequestIdSchema, "params"), validate(updateSeekerRequestSchema), controller.updateMySeekerRequest);
router.patch("/:id/status", authorizeRoles("seeker"), validate(seekerRequestIdSchema, "params"), validate(seekerRequestStatusSchema), controller.updateMySeekerRequestStatus);
module.exports = router;
