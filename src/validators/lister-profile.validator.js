const Joi = require("joi");

const listerProfileFields = {
  display_name: Joi.string().trim().min(2).max(150).required(),
  lister_type: Joi.string().valid("landlord", "authorised_agent").required(),
  business_name: Joi.string().trim().max(150).allow("", null),
  bio: Joi.string().trim().max(2000).allow("", null),
  contact_phone: Joi.string().trim().min(7).max(25).required(),
  contact_email: Joi.string().trim().email().max(255).required(),
  business_address: Joi.string().trim().max(255).allow("", null),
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
