const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const PUBLIC_FIELDS = [
  "id", "display_name", "lister_type", "business_name", "bio",
  "approval_status", "created_at", "updated_at",
];

const assertListerRole = (user) => {
  if (!["landlord", "agent"].includes(user.role)) {
    throw new ApiError(403, "Only landlord and agent accounts can manage lister profiles.");
  }
};

const getOwnProfile = async (user) => {
  assertListerRole(user);
  const profile = await db("lister_profiles").where({ user_id: user.id }).first();
  if (!profile) throw new ApiError(404, "Lister profile not found.");
  return profile;
};

const createProfile = async (user, data) => {
  assertListerRole(user);
  const existing = await db("lister_profiles").where({ user_id: user.id }).first();
  if (existing) throw new ApiError(409, "A lister profile already exists. Update the existing profile.");
  if (user.role === "landlord" && data.lister_type !== "landlord") {
    throw new ApiError(422, "Landlord accounts must use the landlord lister type.");
  }
  if (user.role === "agent" && data.lister_type !== "authorised_agent") {
    throw new ApiError(422, "Agent accounts must use the authorised_agent lister type.");
  }
  const [profile] = await db("lister_profiles").insert({
    user_id: user.id,
    ...data,
    approval_status: "pending",
  }).returning("*");
  return profile;
};

const updateProfile = async (user, data) => {
  assertListerRole(user);
  const existing = await db("lister_profiles").where({ user_id: user.id }).first();
  if (!existing) throw new ApiError(404, "Lister profile not found.");
  const nextType = data.lister_type || existing.lister_type;
  if ((user.role === "landlord" && nextType !== "landlord") ||
      (user.role === "agent" && nextType !== "authorised_agent")) {
    throw new ApiError(422, "Lister type must match the account role.");
  }
  const requiresReapproval = Object.keys(data).some(
    (field) => field !== "whatsapp_phone"
  );
  const reviewFields = requiresReapproval
    ? {
        approval_status: "pending",
        reviewed_by: null,
        review_notes: null,
        reviewed_at: null,
      }
    : {};

  const [profile] = await db("lister_profiles").where({ user_id: user.id }).update({
    ...data,
    ...reviewFields,
    updated_at: db.fn.now(),
  }).returning("*");
  return profile;
};

const getPublicProfile = async (profileId) => {
  const profile = await db("lister_profiles")
    .select(PUBLIC_FIELDS)
    .where({ id: profileId, approval_status: "approved" })
    .first();
  if (!profile) throw new ApiError(404, "Approved lister profile not found.");
  const account = await db("users")
    .join("lister_profiles", "users.id", "lister_profiles.user_id")
    .select("users.verification_status")
    .where("lister_profiles.id", profileId)
    .first();
  return {
    ...profile,
    verification_status: account?.verification_status || "unverified",
    verification_disclaimer: "Account verification is not a guarantee of property ownership, legal title, or property condition.",
  };
};

const listForAdmin = async ({ page = 1, limit = 20, status }) => {
  const query = db("lister_profiles")
    .join("users", "lister_profiles.user_id", "users.id");
  if (status) query.where("lister_profiles.approval_status", status);
  const [{ count }] = await query.clone().count("lister_profiles.id as count");
  const profiles = await query.clone().select(
    "lister_profiles.*", "users.first_name", "users.last_name",
    "users.email as account_email", "users.role as account_role",
    "users.verification_status"
  ).orderBy("lister_profiles.created_at", "desc")
    .limit(limit).offset((page - 1) * limit);
  return { profiles, pagination: { page, limit, total: Number(count), total_pages: Math.ceil(Number(count) / limit) } };
};

const reviewProfile = async (profileId, adminId, { approval_status, review_notes }) => {
  const [profile] = await db("lister_profiles").where({ id: profileId }).update({
    approval_status,
    reviewed_by: adminId,
    review_notes: review_notes || null,
    reviewed_at: db.fn.now(),
    updated_at: db.fn.now(),
  }).returning(PUBLIC_FIELDS);
  if (!profile) throw new ApiError(404, "Lister profile not found.");
  return profile;
};

module.exports = { createProfile, getOwnProfile, updateProfile, getPublicProfile, listForAdmin, reviewProfile };
