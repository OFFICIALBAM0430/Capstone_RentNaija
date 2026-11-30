const ApiError = require("../utils/ApiError");

const validate = (schema, property = "body") => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: false,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message.replace(/"/g, ""),
      }));

      const validationError = new ApiError(
        422,
        "Request validation failed."
      );

      validationError.errors = errors;

      return next(validationError);
    }

    req.validated = req.validated || {};
    req.validated[property] = value;

    next();
  };
};

module.exports = validate;
