const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const listProperties = async (filters) => {
  const { state, lga, area, property_type, min_rent, max_rent, bedrooms, page = 1, limit = 20 } = filters;
  const query = db("properties").where("status", "available")
    .select("id", "title", "description", "property_type", "state", "lga", "area", "rent_amount", "rent_period", "bedrooms", "bathrooms", "amenities", "extra_fees", "created_at");
  if (state) query.whereILike("state", state);
  if (lga) query.whereILike("lga", lga);
  if (area) query.whereILike("area", `%${area}%`);
  if (property_type) query.whereILike("property_type", property_type);
  if (min_rent !== undefined) query.where("rent_amount", ">=", min_rent);
  if (max_rent !== undefined) query.where("rent_amount", "<=", max_rent);
  if (bedrooms !== undefined) query.where("bedrooms", ">=", bedrooms);
  const [{ count }] = await Promise.all([query.clone().clearSelect().clearOrder().count("* as count")]);
  const properties = await query.orderBy("created_at", "desc").limit(limit).offset((page - 1) * limit);
  return { properties, pagination: { page, limit, total: Number(count), total_pages: Math.ceil(Number(count) / limit) } };
};

const getProperty = async (id) => {
  const property = await db("properties").where({ id }).whereNot("status", "deactivated").first();
  if (!property) throw new ApiError(404, "Property not found.");
  return property;
};

const assertOwner = async (id, userId) => {
  const property = await db("properties").where({ id }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  if (property.owner_id !== userId) throw new ApiError(403, "You can only manage your own listings.");
};

const assertVerifiedPublisher = (user) => {
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can manage listings.");
  }
};

const createProperty = async (user, data) => {
  assertVerifiedPublisher(user);
  const [property] = await db("properties").insert({ ...data, owner_id: user.id, status: "draft" }).returning("*");
  return property;
};

const updateProperty = async (id, user, data) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);
  const [property] = await db("properties").where({ id }).update({ ...data, updated_at: db.fn.now() }).returning("*");
  return property;
};

const updatePropertyStatus = async (id, user, status) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);
  const [property] = await db("properties").where({ id }).update({ status, updated_at: db.fn.now() }).returning("*");
  return property;
};

const deleteProperty = async (id, user) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);
  await db("properties").where({ id }).update({ status: "deactivated", updated_at: db.fn.now() });
};

module.exports = { listProperties, getProperty, createProperty, updateProperty, updatePropertyStatus, deleteProperty };
