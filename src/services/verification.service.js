
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const AUTHORITY_ROLES = ["landlord", "agent"];

const submitVerificationRequest = async (
  userId,
  {
    identity_document_type,
    identity_evidence_url,
    document_type,
    authority_document_type,
    evidence_url,
    submission_notes,
  }
) => {
  const user = await db("users").where({ id: userId }).first();

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  if (user.role === "admin") {
    throw new ApiError(
      403,
      "Administrator verification is handled through the controlled admin process."
    );
  }

  if (user.verification_status === "verified") {
    throw new ApiError(400, "Your account is already verified.");
  }

  if (!identity_document_type || !identity_evidence_url) {
    throw new ApiError(
      400,
      "Identity document type and identity evidence are required."
    );
  }

  const requiresAuthorityEvidence = AUTHORITY_ROLES.includes(user.role);

  if (
    requiresAuthorityEvidence &&
    (!document_type || !authority_document_type || !evidence_url)
  ) {
    throw new ApiError(
      400,
      "Landlords and agents must provide authority document details and evidence."
    );
  }

  const existingPending = await db("verification_requests")
    .where({ user_id: userId, status: "pending" })
    .first();

  if (existingPending) {
    throw new ApiError(
      409,
      "You already have a verification request pending review."
    );
  }

  return db.transaction(async (trx) => {
    const [request] = await trx("verification_requests")
      .insert({
        user_id: userId,
        identity_document_type,
        identity_evidence_url,
        document_type: requiresAuthorityEvidence ? document_type : null,
        authority_document_type: requiresAuthorityEvidence
          ? authority_document_type
          : null,
        evidence_url: requiresAuthorityEvidence ? evidence_url : null,
        submission_notes: submission_notes || null,
        status: "pending",
      })
      .returning([
        "id",
        "user_id",
        "identity_document_type",
        "authority_document_type",
        "document_type",
        "status",
        "submission_notes",
        "created_at",
      ]);

    await trx("users")
      .where({ id: userId })
      .update({
        verification_status: "pending",
        updated_at: trx.fn.now(),
      });

    return request;
  });
};

const getVerificationStatus = async (userId) => {
  const user = await db("users")
    .select("id", "role", "verification_status")
    .where({ id: userId })
    .first();

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  const latestRequest = await db("verification_requests")
    .select(
      "id",
      "identity_document_type",
      "authority_document_type",
      "document_type",
      "status",
      "submission_notes",
      "admin_notes",
      "reviewed_at",
      "created_at"
    )
    .where({ user_id: userId })
    .orderBy("created_at", "desc")
    .first();


  return {
    verification_status: user.verification_status,
    latest_request: latestRequest || null,
  };
};

module.exports = {
  submitVerificationRequest,
  getVerificationStatus,
};
