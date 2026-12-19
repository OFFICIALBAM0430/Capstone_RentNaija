const express = require("express");
const rateLimit = require("express-rate-limit");
const controller = require("../controllers/assistant.controller");
const validate = require("../middleware/validate.middleware");
const { assistantChatSchema } = require("../validators/assistant.validator");

const router = express.Router();
const assistantLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many assistant messages. Please try again in a minute." }
});

router.post("/chat", assistantLimiter, validate(assistantChatSchema), controller.chat);

module.exports = router;
