const Joi = require("joi");

const rejectHtmlMarkup = (value, helpers) => {
  if (value && /<\/?[a-z][^>]*>/i.test(value)) {
    return helpers.error("string.htmlNotAllowed");
  }
  return value;
};

const plainTextMessages = {
  "string.htmlNotAllowed": "{{#label}} must contain plain text only; HTML tags are not allowed",
};

const listerProfileFields = {
  display_name: Joi.string().trim().min(2).max(150).required().custom(rejectHtmlMarkup).messages(plainTextMessages),
  lister_type: Joi.string().valid("landlord", "authorised_agent").required(),
  business_name: Joi.string().trim().max(150).allow("", null).custom(rejectHtmlMarkup).messages(plainTextMessages),
  bio: Joi.string().trim().max(2000).allow("", null).custom(rejectHtmlMarkup).messages(plainTextMessages),
  contact_phone: Joi.string()
    .trim()
    .pattern(/^(?:0(?:70|80|81|90|91)\d{8}|\+234(?:70|80|81|90|91)\d{8})$/)
    .required()
    .messages({
      "string.pattern.base": "contact_phone must be a valid Nigerian phone number (e.g. 08012345678 or +2348012345678)",
    }),
  contact_email: Joi.string().trim().email().max(255).required(),
  whatsapp_phone: Joi.string()
    .trim()
    .pattern(/^(?:0(?:70|80|81|90|91)\d{8}|\+234(?:70|80|81|90|91)\d{8})$/)
    .required()
    .messages({
      "string.pattern.base": "whatsapp_phone must be a valid Nigerian phone number (e.g. 08012345678 or +2348012345678)",
    }),
  business_address: Joi.string().trim().max(255).allow("", null).custom(rejectHtmlMarkup).messages(plainTextMessages),
};

const createListerProfileSchema = Joi.object(listerProfileFields);
const updateListerProfileSchema = Joi.object({
  ...Object.fromEntries(
    Object.entries(listerProfileFields).map(([key, schema]) => [key, schema.optional()])
  ),
}).min(1);

const reviewListerProfileSchema = Joi.object({
  approval_status: Joi.string().valid("approved", "rejected").required(),
  review_notes: Joi.string().trim().max(1000).allow("", null),
});

const listerProfileIdSchema = Joi.object({
  id: Joi.string().uuid().required(),
});

const listListerProfilesSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid("pending", "approved", "rejected"),
});

module.exports = {
  createListerProfileSchema,
  updateListerProfileSchema,
  reviewListerProfileSchema,
  listerProfileIdSchema,
  listListerProfilesSchema,
};
