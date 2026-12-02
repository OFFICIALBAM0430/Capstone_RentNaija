const Joi = require("joi");

const requestFields = {
  property_type: Joi.string().trim().min(2).max(80),
  state: Joi.string().trim().min(2).max(100),
  lga: Joi.string().trim().min(2).max(100),
  area: Joi.string().trim().min(2).max(150).allow(null, ""),
  min_budget: Joi.number().min(0).allow(null),
  max_budget: Joi.number().positive(),
  bedrooms: Joi.number().integer().min(0).max(50).allow(null),
  bathrooms: Joi.number().integer().min(0).max(50).allow(null),
  description: Joi.string().trim().min(10).max(3000),
  move_in_date: Joi.date().iso().greater("now").allow(null),
};

const createSeekerRequestSchema = Joi.object({
  ...requestFields,
  property_type: requestFields.property_type.required(),
  state: requestFields.state.required(),
  lga: requestFields.lga.required(),
  max_budget: requestFields.max_budget.required(),
  description: requestFields.description.required(),
}).custom((value, helpers) => {
  if (value.min_budget !== undefined && value.min_budget !== null && value.min_budget > value.max_budget) return helpers.error("any.invalid");
  return value;
}).messages({ "any.invalid": "Minimum budget cannot exceed maximum budget." });

const updateSeekerRequestSchema = Joi.object(requestFields).min(1).custom((value, helpers) => {
  if (value.min_budget !== undefined && value.max_budget !== undefined && value.min_budget !== null && value.min_budget > value.max_budget) return helpers.error("any.invalid");
  return value;
}).messages({ "any.invalid": "Minimum budget cannot exceed maximum budget." });

const seekerRequestSearchSchema = Joi.object({
  state: Joi.string().trim().max(100), lga: Joi.string().trim().max(100),
  area: Joi.string().trim().max(150), property_type: Joi.string().trim().max(80),
  min_budget: Joi.number().min(0), max_budget: Joi.number().positive(),
  bedrooms: Joi.number().integer().min(0).max(50), bathrooms: Joi.number().integer().min(0).max(50),
  status: Joi.string().valid("open", "closed"),
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(50).default(20),
}).custom((value, helpers) => {
  if (value.min_budget !== undefined && value.max_budget !== undefined && value.min_budget > value.max_budget) return helpers.error("any.invalid");
  return value;
}).messages({ "any.invalid": "Minimum budget cannot exceed maximum budget." });

const seekerRequestIdSchema = Joi.object({ id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required() });
const seekerRequestStatusSchema = Joi.object({ status: Joi.string().valid("open", "closed").required() });

module.exports = { createSeekerRequestSchema, updateSeekerRequestSchema, seekerRequestSearchSchema, seekerRequestIdSchema, seekerRequestStatusSchema };
