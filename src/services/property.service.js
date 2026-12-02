const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyImageService = require("./property-image.service");

const attachPropertyImages = async (properties) => {
  if (!properties.length) return properties;
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds(properties.map((property) => property.id));
  return properties.map((property) => ({ ...property, images: imagesByProperty[property.id] || [] }));
};

const listProperties = async (filters) => {
  const { state, lga, area, property_type, min_rent, max_rent, bedrooms, page = 1, limit = 20 } = filters;
  const query = db("properties").where("status", "available")
    .leftJoin("lister_profiles", function () {
      this.on("properties.owner_id", "=", "lister_profiles.user_id")
        .andOn("lister_profiles.approval_status", "=", db.raw("?", ["approved"]));
    })
    .select(
      "properties.id", "properties.title", "properties.description",
      "properties.property_type", "properties.state", "properties.lga",
      "properties.area", "properties.rent_amount", "properties.rent_period",
      "properties.bedrooms", "properties.bathrooms", "properties.amenities",
      "properties.extra_fees", "properties.created_at",
      "lister_profiles.id as lister_profile_id",
      "lister_profiles.display_name as lister_display_name",
      "lister_profiles.lister_type", "lister_profiles.business_name as lister_business_name",
      "lister_profiles.bio as lister_bio",
      "lister_profiles.contact_phone as lister_contact_phone",
      "lister_profiles.contact_email as lister_contact_email"
    );
  if (state) query.whereILike("state", state);
  if (lga) query.whereILike("lga", lga);
  if (area) query.whereILike("area", `%${area}%`);
  if (property_type) query.whereILike("property_type", property_type);
  if (min_rent !== undefined) query.where("rent_amount", ">=", min_rent);
  if (max_rent !== undefined) query.where("rent_amount", "<=", max_rent);
  if (bedrooms !== undefined) query.where("bedrooms", ">=", bedrooms);
  const [{ count }] = await Promise.all([query.clone().clearSelect().clearOrder().count("* as count")]);
  const rows = await query.orderBy("created_at", "desc").limit(limit).offset((page - 1) * limit);
  const properties = await attachPropertyImages(rows);
  return { properties, pagination: { page, limit, total: Number(count), total_pages: Math.ceil(Number(count) / limit) } };
};

const listMyProperties = async (userId) => {
  const properties = await db("properties").where({ owner_id: userId }).orderBy("created_at", "desc");
  return attachPropertyImages(properties);
};

const getProperty = async (id) => {
  const property = await db("properties")
    .leftJoin("lister_profiles", function () {
      this.on("properties.owner_id", "=", "lister_profiles.user_id")
        .andOn("lister_profiles.approval_status", "=", db.raw("?", ["approved"]));
    })
    .select(
      "properties.*",
      "lister_profiles.id as lister_profile_id",
      "lister_profiles.display_name as lister_display_name",
      "lister_profiles.lister_type",
      "lister_profiles.business_name as lister_business_name",
      "lister_profiles.bio as lister_bio",
      "lister_profiles.contact_phone as lister_contact_phone",
      "lister_profiles.contact_email as lister_contact_email"
    )
    .where("properties.id", id)
    .where("properties.status", "available")
    .first();
  if (!property) throw new ApiError(404, "Property not found.");
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds([id]);
  return { ...property, images: imagesByProperty[id] || [] };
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

const serializePropertyJsonFields = (data) => {
  const payload = { ...data };
  for (const field of ["amenities", "extra_fees"]) {
    if (Array.isArray(payload[field])) payload[field] = JSON.stringify(payload[field]);
  }
  return payload;
};

const createProperty = async (user, data) => {
  assertVerifiedPublisher(user);
  const payload = serializePropertyJsonFields(data);
  const [property] = await db("properties").insert({ ...payload, owner_id: user.id, status: "draft" }).returning("*");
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

module.exports = { listProperties, listMyProperties, getProperty, createProperty, updateProperty, updatePropertyStatus, deleteProperty };