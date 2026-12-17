
require("dotenv").config();

const Joi = require("joi");

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),

  PORT: Joi.number().default(5000),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default("7d"),
  BREVO_API_KEY: Joi.string().allow("").default(""),
  EMAIL_FROM: Joi.string().email().allow("").default(""),
  EMAIL_FROM_NAME: Joi.string().allow("").default("RentNaija"),
  FRONTEND_URL: Joi.string().uri().allow("").default(""),
}).unknown(true);

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Environment validation error: ${error.message}`);
}

module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  jwt: {
    secret: envVars.JWT_SECRET,
    expiresIn: envVars.JWT_EXPIRES_IN,
  },
  email: {
    brevoApiKey: envVars.BREVO_API_KEY,
    fromEmail: envVars.EMAIL_FROM,
    fromName: envVars.EMAIL_FROM_NAME,
    frontendUrl: envVars.FRONTEND_URL,
  },
};
