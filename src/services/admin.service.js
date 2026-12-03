const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const listVerificationRequests = async ({ page = 1, limit = 20, status }) => {
  const offset = (page - 1) * limit;
  const query = db("verification_requests").join("users", "verification_requests.user_id", "users.id");
  if (status) query.where("verification_requests.status", status);
  const [{ count }] = await query.clone().count("verification_requests.id as count");
  const requests = await query.clone().select(
    "verification_requests.id", "verification_requests.user_id", "users.first_name",
    "users.last_name", "users.email", "users.phone", "users.role",
    "verification_requests.identity_document_type", "verification_requests.authority_document_type",
    "verification_requests.status", "verification_requests.submission_notes",
    "verification_requests.created_at"
  ).orderBy("verification_requests.created_at", "desc").limit(limit).offset(offset);
  return { requests, pagination: { page, limit, total: Number(count), total_pages: Math.ceil(Number(count) / limit) } };
};

const getVerificationRequest = async (requestId) => {
  const request = await db("verification_requests")
    .join("users", "verification_requests.user_id", "users.id")
    .select(
      "verification_requests.id", "verification_requests.user_id", "users.first_name",
      "users.last_name", "users.email", "users.phone", "users.role",
      "verification_requests.identity_document_type", "verification_requests.identity_evidence_reference",
      "verification_requests.identity_evidence_format", "verification_requests.authority_document_type",
      "verification_requests.authority_evidence_reference", "verification_requests.authority_evidence_format",
      "verification_requests.status", "verification_requests.submission_notes",
      "verification_requests.admin_notes", "verification_requests.reviewed_at",
      "verification_requests.created_at"
    ).where("verification_requests.id", requestId).first();
  if (!request) throw new ApiError(404, "Verification request not found.");
  return request;
};

const reviewVerificationRequest = async (requestId, adminId, { status, admin_notes }) => {
  return db.transaction(async (trx) => {
    const request = await trx("verification_requests").where({ id: requestId }).forUpdate().first();
    if (!request) throw new ApiError(404, "Verification request not found.");
    if (request.status !== "pending") throw new ApiError(409, "This verification request has already been reviewed.");
    const [updatedRequest] = await trx("verification_requests").where({ id: requestId }).update({
      status, reviewed_by: adminId, admin_notes: admin_notes || null,
      reviewed_at: trx.fn.now(), updated_at: trx.fn.now(),
    }).returning(["id", "user_id", "status", "admin_notes", "reviewed_by", "reviewed_at"]);
    await trx("users").where({ id: request.user_id }).update({
      verification_status: status === "approved" ? "verified" : "rejected", updated_at: trx.fn.now(),
    });
    return updatedRequest;
  });
};

const verifyAccountAsAdmin = async (userId, adminId, { reason }) => {
  return db.transaction(async (trx) => {
    const target = await trx("users").where({ id: userId }).forUpdate().first();
    if (!target) throw new ApiError(404, "User account not found.");
    if (!["seeker", "landlord", "agent"].includes(target.role)) {
      throw new ApiError(422, "Only seeker, landlord and agent accounts can be verified through this action.");
    }
    if (target.verification_status === "verified") {
      throw new ApiError(409, "This account is already verified.");
    }
    const previousStatus = target.verification_status;
    await trx("users").where({ id: userId }).update({
      verification_status: "verified", updated_at: trx.fn.now(),
    });
    const [action] = await trx("admin_account_verification_actions").insert({
      user_id: userId, admin_id: adminId, previous_status: previousStatus,
      new_status: "verified", reason,
    }).returning(["id", "user_id", "admin_id", "previous_status", "new_status", "reason", "created_at"]);
    return { account: { id: target.id, first_name: target.first_name, last_name: target.last_name, email: target.email, role: target.role, verification_status: "verified" }, audit: action };
  });
};

module.exports = { listVerificationRequests, getVerificationRequest, reviewVerificationRequest, verifyAccountAsAdmin };
