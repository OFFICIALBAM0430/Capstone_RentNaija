const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const createSeekerRequest = async (user, data) => {
  if (user.role !== "seeker") throw new ApiError(403, "Only seekers can publish accommodation requests.");
  const [request] = await db("seeker_requests").insert({ ...data, seeker_id: user.id, status: "open" }).returning("*");
  return request;
};

const listMySeekerRequests = async (userId, filters = {}) => {
  const query = db("seeker_requests").where({ seeker_id: userId });
  if (filters.status) query.where({ status: filters.status });
  const countResult = await query.clone().clearSelect().count("* as count");
  const total = Number(countResult[0]?.count ?? 0);
  const page = filters.page || 1; const limit = filters.limit || 20;
  const requests = await query.orderBy("created_at", "desc").limit(limit).offset((page - 1) * limit);
  return { requests, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
};

const assertApprovedLister = async (user) => {
  if (user.role === "admin") return;
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can browse seeker requests.");
  }
  const profile = await db("lister_profiles")
    .where({ user_id: user.id, approval_status: "approved" }).first();
  if (!profile) throw new ApiError(403, "Your lister profile must be approved to browse seeker requests.");
};

const listSeekerRequests = async (user, filters = {}) => {
  await assertApprovedLister(user);
  const query = db("seeker_requests").join("users", "seeker_requests.seeker_id", "users.id")
    .where("seeker_requests.status", "open").where("users.is_active", true)
    .select("seeker_requests.id", "seeker_requests.property_type", "seeker_requests.state", "seeker_requests.lga",
      "seeker_requests.area", "seeker_requests.min_budget", "seeker_requests.max_budget", "seeker_requests.bedrooms",
      "seeker_requests.bathrooms", "seeker_requests.description", "seeker_requests.move_in_date",
      "seeker_requests.created_at", "seeker_requests.updated_at");
  if (filters.state) query.whereILike("seeker_requests.state", filters.state);
  if (filters.lga) query.whereILike("seeker_requests.lga", filters.lga);
  if (filters.area) query.whereILike("seeker_requests.area", `%${filters.area}%`);
  if (filters.property_type) query.whereILike("seeker_requests.property_type", filters.property_type);
  if (filters.min_budget !== undefined) query.where("seeker_requests.max_budget", ">=", filters.min_budget);
  if (filters.max_budget !== undefined) query.where((b) => b.whereNull("seeker_requests.min_budget").orWhere("seeker_requests.min_budget", "<=", filters.max_budget));
  if (filters.bedrooms !== undefined) query.where((b) => b.whereNull("seeker_requests.bedrooms").orWhere("seeker_requests.bedrooms", ">=", filters.bedrooms));
  if (filters.bathrooms !== undefined) query.where((b) => b.whereNull("seeker_requests.bathrooms").orWhere("seeker_requests.bathrooms", ">=", filters.bathrooms));
  const countResult = await query.clone().clearSelect().countDistinct("seeker_requests.id as count");
  const total = Number(countResult[0]?.count ?? 0);
  const page = filters.page || 1; const limit = filters.limit || 20;
  const requests = await query.orderBy("seeker_requests.created_at", "desc").limit(limit).offset((page - 1) * limit);
  return { requests, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
};

const getSeekerRequest = async (id, user) => {
  if (["landlord", "agent"].includes(user.role)) await assertApprovedLister(user);
  const request = await db("seeker_requests")
    .join("users", "seeker_requests.seeker_id", "users.id")
    .select("seeker_requests.*")
    .where("seeker_requests.id", id)
    .where("users.is_active", true)
    .first();
  if (!request || (request.status !== "open" && request.seeker_id !== user.id)) throw new ApiError(404, "Accommodation request not found.");
  if (request.seeker_id !== user.id && !["landlord", "agent", "admin"].includes(user.role)) throw new ApiError(403, "You do not have permission to view this request.");
  if (request.seeker_id !== user.id && user.role !== "admin") {
    const { seeker_id, ...safeRequest } = request;
    return safeRequest;
  }
  return request;
};

const updateMySeekerRequest = async (id, userId, data) => {
  const existing = await db("seeker_requests").where({ id }).first();
  if (!existing) throw new ApiError(404, "Accommodation request not found.");
  if (existing.seeker_id !== userId) throw new ApiError(403, "You can only update your own requests.");
  if (existing.status !== "open") throw new ApiError(422, "Closed requests cannot be edited.");

  // Validate the effective range, including values retained from the existing record.
  const effectiveMinBudget = data.min_budget !== undefined ? data.min_budget : existing.min_budget;
  const effectiveMaxBudget = data.max_budget !== undefined ? data.max_budget : existing.max_budget;
  if (
    effectiveMinBudget !== null &&
    effectiveMinBudget !== undefined &&
    Number(effectiveMinBudget) > Number(effectiveMaxBudget)
  ) {
    throw new ApiError(422, "Minimum budget cannot exceed maximum budget.");
  }

  const [request] = await db("seeker_requests").where({ id }).update({ ...data, updated_at: db.fn.now() }).returning("*");
  return request;
};

const updateMySeekerRequestStatus = async (id, userId, status) => {
  const existing = await db("seeker_requests").where({ id }).first();
  if (!existing) throw new ApiError(404, "Accommodation request not found.");
  if (existing.seeker_id !== userId) throw new ApiError(403, "You can only manage your own requests.");
  const [request] = await db("seeker_requests").where({ id }).update({ status, updated_at: db.fn.now() }).returning("*");
  return request;
};

module.exports = { createSeekerRequest, listMySeekerRequests, listSeekerRequests, getSeekerRequest, updateMySeekerRequest, updateMySeekerRequestStatus };
