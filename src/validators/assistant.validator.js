const Joi = require("joi");

const assistantChatSchema = Joi.object({
  messages: Joi.array().items(
    Joi.object({
      role: Joi.string().valid("user", "assistant").required(),
      content: Joi.string().trim().min(1).max(2000).required()
    }).required()
  ).min(1).max(7).required()
});

module.exports = { assistantChatSchema };
