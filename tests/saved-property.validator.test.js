const {
  savePropertySchema,
  savedPropertyIdSchema,
} = require("../src/validators/saved-property.validator");

describe("Saved property validators", () => {
  test("accepts a valid property UUID when saving", () => {
    const result = savePropertySchema.validate({
      property_id: "65a014c5-e071-4d11-94f1-c840659dde4c",
    });

    expect(result.error).toBeUndefined();
  });

  test("rejects a missing or malformed property UUID", () => {
    expect(savePropertySchema.validate({}).error).toBeDefined();
    expect(savePropertySchema.validate({ property_id: "not-a-uuid" }).error).toBeDefined();
  });

  test("rejects unexpected fields in the save request", () => {
    const result = savePropertySchema.validate({
      property_id: "65a014c5-e071-4d11-94f1-c840659dde4c",
      user_id: "attacker-controlled",
    });

    expect(result.error).toBeDefined();
  });

  test("accepts a valid UUID route parameter when removing", () => {
    const result = savedPropertyIdSchema.validate({
      propertyId: "65a014c5-e071-4d11-94f1-c840659dde4c",
    });

    expect(result.error).toBeUndefined();
  });

  test("rejects a malformed UUID route parameter", () => {
    expect(savedPropertyIdSchema.validate({ propertyId: "invalid" }).error).toBeDefined();
  });
});
