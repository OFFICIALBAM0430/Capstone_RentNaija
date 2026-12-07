const Joi = require("joi");

const propertyFields = {
  title: Joi.string().trim().min(5).max(150),
  description: Joi.string().trim().min(20).max(5000),
  property_type: Joi.string().trim().min(2).max(80),
  state: Joi.string().trim().min(2).max(100),
  city: Joi.string().trim().min(2).max(120).allow(null),
  lga: Joi.string().trim().min(2).max(100),
  area: Joi.string().trim().min(2).max(150),
  address: Joi.string().trim().max(255).allow("", null),
  neighbourhood: Joi.string().trim().max(150).allow("", null),
  toilets: Joi.number().integer().min(0).max(50),
  parking_spaces: Joi.number().integer().min(0).max(100),
  furnishing_status: Joi.string().valid("furnished", "semi_furnished", "unfurnished").allow(null),
  is_serviced: Joi.boolean(),
  is_shared: Joi.boolean(),
  plot_size_sqm: Joi.number().positive().allow(null),
  plot_size: Joi.number().positive().allow(null),
  plot_size_unit: Joi.string().valid("sqm", "acres", "hectares").default("sqm"),

  rent_amount: Joi.number().positive(),
  rent_period: Joi.string().trim().min(3).max(30),
  bedrooms: Joi.number().integer().min(0).max(50),
  bathrooms: Joi.number().integer().min(0).max(50),
  amenities: Joi.array().items(Joi.string().trim().max(80)).max(30),
  extra_fees: Joi.array().items(Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    applicability: Joi.string().valid("applicable", "not_applicable", "unknown"),
    amount_type: Joi.string().valid("fixed", "percentage").default("fixed"),
    amount: Joi.number().min(0).allow(null),
    amount_confirmed: Joi.boolean().default(false),
    description: Joi.string().trim().max(300).allow("", null),
  })).max(30).unique((a, b) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase()),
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
  .min(1)
  .custom((value, helpers) => {
    if (Object.keys(value).length === 0) {
      return helpers.error("object.min", { limit: 1 });
    }
    return value;
  });

const propertySearchSchema = Joi.object({
  state: Joi.string().trim().max(100),
  city: Joi.string().trim().max(120),
  lga: Joi.string().trim().max(100),
  area: Joi.string().trim().max(150),
  property_type: Joi.string().trim().max(80),
  min_rent: Joi.number().min(0),
  max_rent: Joi.number().positive(),
  bedrooms: Joi.number().integer().min(0).max(50),
  bathrooms: Joi.number().integer().min(0).max(50),
  neighbourhood: Joi.string().trim().max(150),
  rent_period: Joi.string().trim().max(30),
  min_bedrooms: Joi.number().integer().min(0).max(50),
  max_bedrooms: Joi.number().integer().min(0).max(50),
  toilets: Joi.number().integer().min(0).max(50),
  parking_spaces: Joi.number().integer().min(0).max(100),
  furnishing_status: Joi.string().valid("furnished", "semi_furnished", "unfurnished"),
  is_serviced: Joi.boolean(),
  is_shared: Joi.boolean(),
  plot_size_unit: Joi.string().valid("sqm", "acres", "hectares").default("sqm"),
  min_plot_size: Joi.number().min(0),
  max_plot_size: Joi.number().positive(),
  min_plot_size_sqm: Joi.number().min(0),
  max_plot_size_sqm: Joi.number().positive(),
  date_added: Joi.string().valid("today", "week", "month"),
  amenities: Joi.alternatives().try(Joi.string().max(80), Joi.array().items(Joi.string().max(80)).max(20)),
  keyword: Joi.string().trim().max(150),
  reference: Joi.string().trim().max(30),
  sort: Joi.string().valid("newest", "oldest", "price_asc", "price_desc").default("newest"),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
}).custom((value, helpers) => {
  if (value.min_rent !== undefined && value.max_rent !== undefined && value.min_rent > value.max_rent) return helpers.error("any.invalid");
  if (value.min_bedrooms !== undefined && value.max_bedrooms !== undefined && value.min_bedrooms > value.max_bedrooms) return helpers.error("any.invalid");
  const minPlot = value.min_plot_size ?? value.min_plot_size_sqm;
  const maxPlot = value.max_plot_size ?? value.max_plot_size_sqm;
  if (minPlot !== undefined && maxPlot !== undefined && minPlot > maxPlot) return helpers.error("any.invalid");
  if (value.plot_size !== undefined && value.plot_size_unit === undefined) value.plot_size_unit = "sqm";
  if ((["price_asc", "price_desc"].includes(value.sort) || value.min_rent !== undefined || value.max_rent !== undefined) && !value.rent_period) return helpers.error("any.custom", { message: "rent_period is required for rent ranges and price sorting so monthly and annual prices are never mixed." });
  return value;
}).messages({ "any.invalid": "Minimum rent, bedroom count or plot size cannot exceed its maximum." });

const updatePropertyStatusSchema = Joi.object({
  status: Joi.string().valid("draft", "available", "unavailable", "rented", "deactivated").required(),
});

const propertyIdSchema = Joi.object({
  id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

const propertyAgentParamsSchema = Joi.object({
  id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
  agentId: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

const propertyImageParamsSchema = Joi.object({
  id: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
  imageId: Joi.string().guid({ version: ["uuidv4", "uuidv5"] }).required(),
});

module.exports = {
  createPropertySchema,
  updatePropertySchema,
  propertySearchSchema,
  updatePropertyStatusSchema,
  propertyIdSchema,
  propertyImageParamsSchema,
  propertyAgentParamsSchema,
};
