const {
  createSeekerRequestSchema, updateSeekerRequestSchema,
  seekerRequestSearchSchema, seekerRequestIdSchema, seekerRequestStatusSchema,
} = require("../src/validators/seeker-request.validator");

describe("Seeker request validation", () => {
  const validRequest = {
    property_type: "Apartment", state: "Lagos", lga: "Ikeja", area: "Allen Avenue",
    min_budget: 500000, max_budget: 1500000, bedrooms: 2, bathrooms: 2,
    description: "Looking for a two-bedroom apartment around Ikeja.",
  };
  test("accepts a valid accommodation request", () => {
    expect(createSeekerRequestSchema.validate(validRequest).error).toBeUndefined();
  });
  test("requires property type, location, maximum budget and description", () => {
    const { max_budget, ...missingBudget } = validRequest;
    expect(createSeekerRequestSchema.validate(missingBudget).error).toBeDefined();
    const { state, ...missingLocation } = validRequest;
    expect(createSeekerRequestSchema.validate(missingLocation).error).toBeDefined();
  });
  test("rejects minimum budget above maximum budget", () => {
    expect(createSeekerRequestSchema.validate({ ...validRequest, min_budget: 2000000 }).error).toBeDefined();
  });
  test("accepts partial updates and rejects empty updates", () => {
    expect(updateSeekerRequestSchema.validate({ area: "Yaba" }).error).toBeUndefined();
    expect(updateSeekerRequestSchema.validate({}).error).toBeDefined();
  });
  test("validates search filters and budget range", () => {
    expect(seekerRequestSearchSchema.validate({ state: "Lagos", min_budget: 300000, max_budget: 2000000 }).error).toBeUndefined();
    expect(seekerRequestSearchSchema.validate({ min_budget: 3000000, max_budget: 1000000 }).error).toBeDefined();
  });
  test("validates request IDs and status", () => {
    expect(seekerRequestIdSchema.validate({ id: "550e8400-e29b-41d4-a716-446655440000" }).error).toBeUndefined();
    expect(seekerRequestStatusSchema.validate({ status: "closed" }).error).toBeUndefined();
    expect(seekerRequestStatusSchema.validate({ status: "pending" }).error).toBeDefined();
  });
});
