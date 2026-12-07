const Joi = require("joi");
const reportIdSchema = Joi.object({ id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required() });
const rejectHtmlMarkup = (value, helpers) => {
  if (value && /<\/?[a-z][^>]*>/i.test(value)) {
    return helpers.error("string.htmlNotAllowed");
  }
  return value;
};
const plainTextMessages = {
  "string.htmlNotAllowed": "{{#label}} must contain plain text only; HTML tags are not allowed",
};
const createReportSchema = Joi.object({
  property_id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
  reason: Joi.string().valid("fake_listing", "incorrect_information", "duplicate_listing", "unavailable_property", "suspicious_contact", "other").required(),
  description: Joi.string().trim().min(10).max(3000).required()
    .custom(rejectHtmlMarkup).messages(plainTextMessages),
});
const reportListSchema = Joi.object({
  status: Joi.string().valid("pending", "reviewing", "resolved", "dismissed"),
  reason: Joi.string().valid("fake_listing", "incorrect_information", "duplicate_listing", "unavailable_property", "suspicious_contact", "other"),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});
const reviewReportSchema = Joi.object({
  status: Joi.string().valid("reviewing", "resolved", "dismissed").required(),
  admin_notes: Joi.string().trim().max(3000).custom(rejectHtmlMarkup)
    .messages(plainTextMessages).allow("", null),
});
module.exports = { reportIdSchema, createReportSchema, reportListSchema, reviewReportSchema };
