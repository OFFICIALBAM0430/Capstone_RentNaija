const { submitVerificationSchema } = require("../src/validators/verification.validator");

describe("post-registration identity verification validation", () => {
  const identityOnly = {
    identity_document_type: "national_id",
    identity_evidence_reference: "rentnaija/private-verification/user-1/identity/document",
    identity_evidence_format: "pdf",
  };

  test("accepts identity evidence without requiring authority evidence at schema level", () => {
    expect(submitVerificationSchema.validate(identityOnly).error).toBeUndefined();
  });

  test("requires identity document type, reference, and supported format", () => {
    expect(submitVerificationSchema.validate({}).error).toBeDefined();
    expect(submitVerificationSchema.validate({ ...identityOnly, identity_evidence_format: "exe" }).error).toBeDefined();
  });

  test("accepts authority evidence fields for landlord and agent workflows", () => {
    expect(submitVerificationSchema.validate({
      ...identityOnly,
      authority_document_type: "authorisation_letter",
      authority_evidence_reference: "rentnaija/private-verification/user-1/authority/letter",
      authority_evidence_format: "jpg",
    }).error).toBeUndefined();
  });
});
