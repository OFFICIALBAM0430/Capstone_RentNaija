const Joi = require("joi");

const reviewVerificationSchema = Joi.object({
  status: Joi.string()
    .valid("approved", "rejected")
    .required(),

  admin_notes: Joi.when("status", {
    is: "rejected",
    then: Joi.string().trim().min(5).max(1000).required(),
    otherwise: Joi.string().trim().max(1000).allow("", null),
  }),
});

const listVerificationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid("pending", "approved", "rejected"),
});

module.exports = {
  reviewVerificationSchema,
  listVerificationSchema,
};
