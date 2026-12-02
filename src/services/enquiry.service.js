const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const createEnquiry = async (user, data) => {
  if (user.role !== "seeker") throw new ApiError(403, "Only seekers can send property enquiries.");
  const property = await db("properties")
    .join("users", "properties.owner_id", "users.id")
    .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
    .where("properties.id", data.property_id).where("properties.status", "available")
    .where("users.is_active", true).where("users.verification_status", "verified")
    .where("lister_profiles.approval_status", "approved")
    .select("properties.id", "properties.owner_id").first();
  if (!property) throw new ApiError(404, "Available property not found.");
  if (property.owner_id === user.id) throw new ApiError(422, "You cannot enquire about your own property.");
  const [enquiry] = await db("enquiries").insert({
    property_id: property.id, seeker_id: user.id, lister_id: property.owner_id,
    message: data.message, phone: data.phone || user.phone, email: data.email || user.email,
  }).returning("*");
  return enquiry;
};

const listMyEnquiries = async (user) => {
  const query = db("enquiries").join("properties", "enquiries.property_id", "properties.id")
    .select("enquiries.id", "enquiries.property_id", "properties.title as property_title",
      "enquiries.message", "enquiries.status", "enquiries.lister_response",
      "enquiries.created_at", "enquiries.updated_at");
  if (user.role === "seeker") query.where("enquiries.seeker_id", user.id);
  else if (["landlord", "agent"].includes(user.role)) query.where("enquiries.lister_id", user.id);
  else throw new ApiError(403, "Only seekers and listers can view enquiries.");
  return query.orderBy("enquiries.created_at", "desc");
};

const updateEnquiry = async (id, user, data) => {
  const enquiry = await db("enquiries").where({ id }).first();
  if (!enquiry) throw new ApiError(404, "Enquiry not found.");
  if (user.role === "seeker" && enquiry.seeker_id === user.id) {
    if (enquiry.status !== "pending") throw new ApiError(422, "Only pending enquiries can be withdrawn.");
    const [updated] = await db("enquiries").where({ id }).update({ status: "closed", updated_at: db.fn.now() }).returning("*");
    return updated;
  }
  if (["landlord", "agent"].includes(user.role) && enquiry.lister_id === user.id) {
    if (!data.lister_response || data.lister_response.trim().length < 2) throw new ApiError(422, "A response message is required.");
    if (enquiry.status === "closed") throw new ApiError(422, "Closed enquiries cannot be updated.");
    const [updated] = await db("enquiries").where({ id }).update({
      status: "responded", lister_response: data.lister_response,
      responded_at: db.fn.now(), updated_at: db.fn.now(),
    }).returning("*");
    return updated;
  }
  if (user.role === "admin") throw new ApiError(422, "Administrators cannot respond to enquiries.");
  throw new ApiError(403, "You do not have permission to update this enquiry.");
};
module.exports = { createEnquiry, listMyEnquiries, updateEnquiry };
