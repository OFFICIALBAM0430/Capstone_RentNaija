const {
  createPropertySchema,
  updatePropertySchema,
  propertySearchSchema,
  updatePropertyStatusSchema,
  propertyIdSchema,
} = require("../src/validators/property.validator");

describe("Property validation", () => {
  const validProperty = {
    title: "Three Bedroom Apartment",
    description: "A spacious apartment in a secure residential area.",
    property_type: "Apartment",
    state: "Lagos",
    lga: "Ikeja",
    area: "Allen Avenue",
    rent_amount: 2500000,
    rent_period: "yearly",
  };

  test("accepts valid property creation data", () => {
    const { error } = createPropertySchema.validate(validProperty);

    expect(error).toBeUndefined();
  });

  test("rejects property creation without a title", () => {
    const { title, ...invalidProperty } = validProperty;

    const { error } = createPropertySchema.validate(invalidProperty);

    expect(error).toBeDefined();
  });

  test("rejects a negative rent amount", () => {
    const { error } = createPropertySchema.validate({
      ...validProperty,
      rent_amount: -1000,
    });

    expect(error).toBeDefined();
  });

  test("accepts a valid property update", () => {
    const { error } = updatePropertySchema.validate({
      title: "Updated Apartment Title",
    });

    expect(error).toBeUndefined();
  });

  test("rejects an empty property update", () => {
    const { error } = updatePropertySchema.validate({});

    expect(error).toBeDefined();
  });

  test("accepts valid search filters", () => {
    const { error } = propertySearchSchema.validate({
      state: "Lagos",
      min_rent: 500000,
      max_rent: 3000000,
      page: 1,
      limit: 20,
    });

    expect(error).toBeUndefined();
  });

  test("accepts a minimum bathroom search filter", () => {
    const { error } = propertySearchSchema.validate({ bathrooms: 2 });
    expect(error).toBeUndefined();
  });

  test("accepts bathroom count as a search filter", () => {
    const { error } = propertySearchSchema.validate({ bathrooms: 2 });
    expect(error).toBeUndefined();
  });

  test("rejects minimum rent greater than maximum rent", () => {
    const { error } = propertySearchSchema.validate({
      min_rent: 5000000,
      max_rent: 1000000,
    });

    expect(error).toBeDefined();
  });

  test("accepts valid property status", () => {
    const { error } = updatePropertyStatusSchema.validate({
      status: "available",
    });

    expect(error).toBeUndefined();
  });

  test("rejects an unsupported property status", () => {
    const { error } = updatePropertyStatusSchema.validate({
      status: "approved",
    });

    expect(error).toBeDefined();
  });

  test("validates both property and image IDs for photo deletion", () => {
    const { propertyImageParamsSchema } = require("../src/validators/property.validator");
    const { error } = propertyImageParamsSchema.validate({
      id: "550e8400-e29b-41d4-a716-446655440000",
      imageId: "550e8400-e29b-41d4-a716-446655440001",
    });
    expect(error).toBeUndefined();
  });

  test("validates property and image UUIDs for photo deletion", () => {
    const { propertyImageParamsSchema } = require("../src/validators/property.validator");
    const { error } = propertyImageParamsSchema.validate({
      id: "550e8400-e29b-41d4-a716-446655440000",
      imageId: "550e8400-e29b-41d4-a716-446655440001",
    });
    expect(error).toBeUndefined();
  });

  test("accepts a valid UUID property ID", () => {
    const { error } = propertyIdSchema.validate({
      id: "550e8400-e29b-41d4-a716-446655440000",
    });

    expect(error).toBeUndefined();
  });
});
