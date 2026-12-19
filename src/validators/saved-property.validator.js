const Joi = require("joi");

const savePropertySchema = Joi.object({
  property_id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

const savedPropertyIdSchema = Joi.object({
  propertyId: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

module.exports = { savePropertySchema, savedPropertyIdSchema };
