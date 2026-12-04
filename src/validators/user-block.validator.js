const Joi = require("joi");

const userIdSchema = Joi.object({
  userId: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

const createUserBlockSchema = Joi.object({
  blocked_user_id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

module.exports = { userIdSchema, createUserBlockSchema };
