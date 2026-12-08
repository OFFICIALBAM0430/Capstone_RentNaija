const Joi = require("joi");

const duplicatePhotoFlagIdSchema = Joi.object({
  id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

const duplicatePhotoFlagListSchema = Joi.object({
  detection_status: Joi.string().valid("pending", "completed", "failed"),
  review_status: Joi.string().valid("pending", "confirmed_duplicate", "not_duplicate", "action_taken"),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

const rejectHtmlMarkup = (value, helpers) => {
  if (value && /<\/?[a-z][^>]*>/i.test(value)) return helpers.error("string.htmlNotAllowed");
  return value;
};

const reviewDuplicatePhotoFlagSchema = Joi.object({
  review_status: Joi.string()
    .valid("confirmed_duplicate", "not_duplicate", "action_taken")
    .required(),
  admin_notes: Joi.string().trim().max(3000).custom(rejectHtmlMarkup)
    .messages({ "string.htmlNotAllowed": "{{#label}} must contain plain text only; HTML tags are not allowed" })
    .allow("", null),
});

module.exports = {
  duplicatePhotoFlagIdSchema,
  duplicatePhotoFlagListSchema,
  reviewDuplicatePhotoFlagSchema,
};
