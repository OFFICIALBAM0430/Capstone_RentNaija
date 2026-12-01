require('dotenv').config();

const Joi = require('joi');
const envSchema = Joi.object({
    NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(5000),

 DATABASE_URL: Joi.string().uri().required(),
 JWT_SECRET: Joi.string().min(16).required(),
 JWT_EXPIRES_IN: Joi.string().default('7d'),
}).unknown(true); 

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Environment validation error: ${error.message}`);
}


 module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  databaseUrl: envVars.DATABASE_URL,
  jwt: {
    secret: envVars.JWT_SECRET,
    expiresIn: envVars.JWT_EXPIRES_IN,
  },
};