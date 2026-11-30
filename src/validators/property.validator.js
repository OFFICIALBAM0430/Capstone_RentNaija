const Joi = require("joi");

const propertyFields = {
  title: Joi.string().trim().min(5).max(150),
  description: Joi.string().trim().min(20).max(5000),
  property_type: Joi.string().trim().min(2).max(80),
  state: Joi.string().trim().min(2).max(100),
  lga: Joi.string().trim().min(2).max(100),
  area: Joi.string().trim().min(2).max(150),
  address: Joi.string().trim().max(255).allow("", null),
  rent_amount: Joi.number().positive(),
  rent_period: Joi.string().trim().min(3).max(30),
  bedrooms: Joi.number().integer().min(0).max(50),
  bathrooms: Joi.number().integer().min(0).max(50),
  amenities: Joi.array().items(
    Joi.string().trim().max(80)
  ).max(30),
  extra_fees: Joi.array().items(
    Joi.object({
      name: Joi.string().trim().min(2).max(100).required(),
      amount: Joi.number().min(0).required(),
      description: Joi.string().trim().max(300).allow("", null),
    })
  ).max(30),
};

const createPropertySchema = Joi.object({
  ...propertyFields,
  title: propertyFields.title.required(),
  description: propertyFields.description.required(),
  property_type: propertyFields.property_type.required(),
  state: propertyFields.state.required(),
  lga: propertyFields.lga.required(),
  area: propertyFields.area.required(),
  rent_amount: propertyFields.rent_amount.required(),
  rent_period: propertyFields.rent_period.required(),
});

const updatePropertySchema = Joi.object(propertyFields)
  .min(1);

module.exports = {
  createPropertySchema,
  updatePropertySchema,
};
