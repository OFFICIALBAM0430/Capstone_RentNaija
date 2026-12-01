const Joi = require("joi");

const submitVerificationSchema = Joi.object({
  identity_document_type: Joi.string()
    .valid(
      "national_id",
      "passport",
      "drivers_license",
      "voters_card",
      "professional_id",
      "work_id",
      "other"
    )
    .required(),

  identity_evidence_reference: Joi.string()
    .trim()
    .min(5)
    .max(255)
    .required(),

  identity_evidence_format: Joi.string()
    .lowercase()
    .valid("jpg", "jpeg", "png", "pdf")
    .required(),

  authority_document_type: Joi.string()
    .valid(
      "ownership_deed",
      "authorisation_letter",
      "utility_bill",
      "cac_certificate",
      "other"
    )
    .allow(null),

  authority_evidence_reference: Joi.string()
    .trim()
    .min(5)
    .max(255)
    .allow(null, ""),

  authority_evidence_format: Joi.string()
    .lowercase()
    .valid("jpg", "jpeg", "png", "pdf")
    .allow(null, ""),

  submission_notes: Joi.string()
    .trim()
    .max(1000)
    .allow("", null),
});

const updateProfileSchema = Joi.object({
  first_name: Joi.string().trim().min(2).max(120),
  last_name: Joi.string().trim().min(2).max(120),
  phone: Joi.string().trim().min(7).max(25),
}).min(1);

module.exports = {
  submitVerificationSchema,
  updateProfileSchema,
};
