const { createEnquirySchema, updateEnquirySchema, idSchema } = require("../src/validators/enquiry.validator");

describe("Enquiry validators", () => {
  test("requires a valid property id and meaningful message", () => {
    expect(createEnquirySchema.validate({ property_id: "not-a-uuid", message: "Hello there, I am interested" }).error).toBeTruthy();
    expect(createEnquirySchema.validate({ property_id: "b2c8b39e-1d9b-4b73-8a9e-cc6d5f8d5a11", message: "I am interested in viewing this property." }).error).toBeUndefined();
  });
  test("allows a seeker to withdraw with an empty body", () => {
    expect(updateEnquirySchema.validate({}).error).toBeUndefined();
  });
  test("validates enquiry route ids", () => {
    expect(idSchema.validate({ id: "invalid" }).error).toBeTruthy();
  });
});
