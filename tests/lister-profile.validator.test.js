const {
  createListerProfileSchema,
  updateListerProfileSchema,
  reviewListerProfileSchema,
  listerProfileIdSchema,
  listListerProfilesSchema,
} = require("../src/validators/lister-profile.validator");

describe("Lister profile validation", () => {
  const validProfile = {
    display_name: "Adebayo Properties",
    lister_type: "authorised_agent",
    contact_phone: "+2348012345678",
    whatsapp_phone: "+2348012345678",
    contact_email: "contact@example.com",
  };

  test("requires a valid WhatsApp number when creating a profile", () => {
    const profileWithoutWhatsapp = {
      display_name: "Adebayo Properties",
      lister_type: "authorised_agent",
      contact_phone: "+2348012345678",
      contact_email: "contact@example.com",
    };

    expect(createListerProfileSchema.validate(profileWithoutWhatsapp).error).toBeDefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      whatsapp_phone: "not-a-phone",
    }).error).toBeDefined();
  });

  test("accepts a valid WhatsApp number as a partial update", () => {
    expect(updateListerProfileSchema.validate({
      whatsapp_phone: "+2348098765432",
    }).error).toBeUndefined();
    expect(updateListerProfileSchema.validate({
      whatsapp_phone: "not-a-phone",
    }).error).toBeDefined();
  });

  test("accepts a valid authorised agent profile", () => {
    expect(createListerProfileSchema.validate(validProfile).error).toBeUndefined();
  });

  test("accepts a valid landlord profile", () => {
    expect(createListerProfileSchema.validate({
      ...validProfile,
      lister_type: "landlord",
    }).error).toBeUndefined();
  });

  test("rejects property_manager and unsupported lister types", () => {
    expect(createListerProfileSchema.validate({
      ...validProfile,
      lister_type: "property_manager",
    }).error).toBeDefined();
  });

  test("requires display name and valid contact information", () => {
    expect(createListerProfileSchema.validate({
      ...validProfile,
      display_name: "A",
    }).error).toBeDefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      contact_email: "not-an-email",
    }).error).toBeDefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      contact_phone: "123",
    }).error).toBeDefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      contact_phone: "abcdefg",
    }).error).toBeDefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      contact_phone: "08012345678",
    }).error).toBeUndefined();
    expect(createListerProfileSchema.validate({
      ...validProfile,
      contact_phone: "+2348012345678",
    }).error).toBeUndefined();
  });

  test("accepts plain-text bios and rejects HTML/script markup", () => {
    expect(updateListerProfileSchema.validate({ bio: "Experienced landlord" }).error).toBeUndefined();
    expect(updateListerProfileSchema.validate({ bio: "<script>alert(1)</script>" }).error).toBeDefined();
    expect(updateListerProfileSchema.validate({ bio: "<img src=x onerror=alert(1)>" }).error).toBeDefined();
  });


  test("rejects HTML markup in display name, business name, and business address", () => {
    const fields = ["display_name", "business_name", "business_address"];
    const markup = "<b>Test</b> Landlord";

    for (const field of fields) {
      expect(createListerProfileSchema.validate({
        ...validProfile,
        [field]: markup,
      }).error).toBeDefined();

      expect(updateListerProfileSchema.validate({
        [field]: markup,
      }).error).toBeDefined();
    }
  });

  test("accepts plain text and preserves optional empty business fields", () => {
    expect(createListerProfileSchema.validate({
      ...validProfile,
      display_name: "Test Landlord",
      business_name: "ABC Properties Ltd",
      business_address: "12 Example Street, Abuja",
    }).error).toBeUndefined();

    expect(updateListerProfileSchema.validate({
      business_name: "",
      business_address: null,
    }).error).toBeUndefined();
  });

  test("accepts partial updates and rejects empty updates", () => {
    expect(updateListerProfileSchema.validate({ bio: "Experienced landlord" }).error).toBeUndefined();
    expect(updateListerProfileSchema.validate({}).error).toBeDefined();
  });

  test("accepts only approved or rejected admin review decisions", () => {
    expect(reviewListerProfileSchema.validate({ approval_status: "approved" }).error).toBeUndefined();
    expect(reviewListerProfileSchema.validate({ approval_status: "pending" }).error).toBeDefined();
  });

  test("validates profile IDs and admin list filters", () => {
    expect(listerProfileIdSchema.validate({ id: "550e8400-e29b-41d4-a716-446655440000" }).error).toBeUndefined();
    expect(listListerProfilesSchema.validate({ page: 1, limit: 20, status: "pending" }).error).toBeUndefined();
    expect(listListerProfilesSchema.validate({ status: "all" }).error).toBeDefined();
  });
});
