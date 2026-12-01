jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    first: jest.fn(),
  };
  const db = jest.fn(() => query);
  db.transaction = jest.fn();
  db.__query = query;
  return db;
});

const db = require("../src/config/database");
const verificationService = require("../src/services/verification.service");

describe("verification submission service rules", () => {
  const identity = {
    identity_document_type: "national_id",
    identity_evidence_reference: "rentnaija/private-verification/user-1/identity/id-file",
    identity_evidence_format: "pdf",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.where.mockReturnThis();
  });

  test("does not allow administrators to submit public verification requests", async () => {
    db.__query.first.mockResolvedValue({ id: "admin-1", role: "admin", verification_status: "unverified" });

    await expect(verificationService.submitVerificationRequest("admin-1", identity))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("requires identity evidence to belong to the submitting user", async () => {
    db.__query.first.mockResolvedValue({ id: "user-1", role: "seeker", verification_status: "unverified" });

    await expect(verificationService.submitVerificationRequest("user-1", {
      ...identity,
      identity_evidence_reference: "rentnaija/private-verification/another-user/identity/file",
    })).rejects.toMatchObject({ statusCode: 400 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("requires additional authority evidence for landlords", async () => {
    db.__query.first.mockResolvedValue({ id: "user-1", role: "landlord", verification_status: "unverified" });

    await expect(verificationService.submitVerificationRequest("user-1", identity))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("requires additional authority evidence for agents", async () => {
    db.__query.first.mockResolvedValue({ id: "user-1", role: "agent", verification_status: "unverified" });

    await expect(verificationService.submitVerificationRequest("user-1", identity))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("does not allow a verified account to submit another verification request", async () => {
    db.__query.first.mockResolvedValue({ id: "user-1", role: "seeker", verification_status: "verified" });

    await expect(verificationService.submitVerificationRequest("user-1", identity))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(db.transaction).not.toHaveBeenCalled();
  });
});
