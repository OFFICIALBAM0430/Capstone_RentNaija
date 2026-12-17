const Joi = require("joi");

const passwordSchema = Joi.string()
  .min(8)
  .max(128)
  .pattern(/^(?=.*[A-Za-z])(?=.*[0-9]).+$/)
  .required()
  .messages({
    "string.min": "Password must be at least 8 characters long.",
    "string.max": "Password cannot exceed 128 characters.",
    "string.pattern.base":
      "Password must contain at least one letter and one number.",
    "any.required": "Password is required.",
  });

const registerSchema = Joi.object({
  first_name: Joi.string().trim().min(2).max(120).required(),
  last_name: Joi.string().trim().min(2).max(120).required(),

  email: Joi.string().trim().lowercase().email().max(150).required(),

  phone: Joi.string().trim().min(7).max(25).required(),

  password: passwordSchema,

  role: Joi.string()
    .valid("seeker", "landlord", "agent")
    .default("seeker"),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().max(150).required(),
}).required();

const resetPasswordSchema = Joi.object({
  token: Joi.string().hex().length(64).required(),
  new_password: passwordSchema,
}).required();

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().max(150).required(),
  password: Joi.string().required(),
}).required();

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
