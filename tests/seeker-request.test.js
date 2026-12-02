const {
  createSeekerRequestSchema,
  updateSeekerRequestSchema,
  seekerRequestSearchSchema,
  seekerRequestIdSchema,
  seekerRequestStatusSchema,
} = require("../src/validators/seeker-request.validator");

const validRequest = {
  property_type: "Flat",
  state: "Rivers",
  lga: "Port Harcourt",
  max_budget: 1500000,
  description: "Looking for a clean two bedroom flat close to public transport.",
};

describe("seeker request validation", () => {
  test("accepts a valid accommodation request", () => {
    expect(createSeekerRequestSchema.validate(validRequest).error).toBeUndefined();
  });

  test("rejects a minimum budget above the maximum", () => {
    expect(createSeekerRequestSchema.validate({ ...validRequest, min_budget: 2000000 }).error).toBeDefined();
  });

  test("rejects missing required fields", () => {
    expect(createSeekerRequestSchema.validate({ property_type: "Flat" }).error).toBeDefined();
  });

  test("allows partial updates but rejects an empty update", () => {
    expect(updateSeekerRequestSchema.validate({ description: "Updated description for the accommodation request." }).error).toBeUndefined();
    expect(updateSeekerRequestSchema.validate({}).error).toBeDefined();
  });

  test("applies pagination defaults to search", () => {
    const { value, error } = seekerRequestSearchSchema.validate({ state: "Rivers" });
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ page: 1, limit: 20 });
  });

  test("rejects inverted budget search ranges", () => {
    expect(seekerRequestSearchSchema.validate({ min_budget: 2000000, max_budget: 1000000 }).error).toBeDefined();
  });

  test("validates UUID and request status", () => {
    expect(seekerRequestIdSchema.validate({ id: "not-a-uuid" }).error).toBeDefined();
    expect(seekerRequestStatusSchema.validate({ status: "open" }).error).toBeUndefined();
    expect(seekerRequestStatusSchema.validate({ status: "active" }).error).toBeDefined();
  });
});
