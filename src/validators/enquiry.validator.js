const Joi = require("joi");
const idSchema = Joi.object({ id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required() });
const createEnquirySchema = Joi.object({
  property_id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
  message: Joi.string().trim().min(10).max(3000).required(),
  phone: Joi.string().trim().min(7).max(25).allow("", null),
  email: Joi.string().email().max(150).allow("", null),
});
const updateEnquirySchema = Joi.object({
  lister_response: Joi.string().trim().min(2).max(3000).required(),
});
module.exports = { idSchema, createEnquirySchema, updateEnquirySchema };
