const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyImageService = require("./property-image.service");

const attachPropertyImages = async (properties) => {
  if (!properties.length) return properties;
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds(
    properties.map((property) => property.id)
  );
  return properties.map((property) => ({
    ...property,
    images: imagesByProperty[property.id] || [],
  }));
};

const approvedListerJoin = function () {
  this.on("properties.owner_id", "=", "lister_profiles.user_id")
    .andOn("lister_profiles.approval_status", "=", db.raw("?", ["approved"]));
};

const listProperties = async (filters) => {
  const {
    state, lga, area, property_type, min_rent, max_rent, bedrooms,
    page = 1, limit = 20,
  } = filters;

  // An inner join is intentional: unapproved or missing lister profiles
  // must never make a listing visible in public search.
  const query = db("properties")
    .innerJoin("lister_profiles", approvedListerJoin)
    .where("properties.status", "available")
    .select(
      "properties.id", "properties.title", "properties.description",
      "properties.property_type", "properties.state", "properties.lga",
      "properties.area", "properties.rent_amount", "properties.rent_period",
      "properties.bedrooms", "properties.bathrooms", "properties.amenities",
      "properties.extra_fees", "properties.created_at",
      "lister_profiles.id as lister_profile_id",
      "lister_profiles.display_name as lister_display_name",
      "lister_profiles.lister_type",
      "lister_profiles.business_name as lister_business_name",
      "lister_profiles.bio as lister_bio",
      "lister_profiles.contact_phone as lister_contact_phone",
      "lister_profiles.contact_email as lister_contact_email"
    );

  if (state) query.whereILike("properties.state", state.trim());
  if (lga) query.whereILike("properties.lga", lga.trim());
  if (area) query.whereILike("properties.area", `%${area.trim()}%`);
  if (property_type) query.whereILike("properties.property_type", property_type.trim());
  if (min_rent !== undefined) query.where("properties.rent_amount", ">=", min_rent);
  if (max_rent !== undefined) query.where("properties.rent_amount", "<=", max_rent);
  if (bedrooms !== undefined) query.where("properties.bedrooms", "=", bedrooms);

  const [{ count }] = await query.clone()
    .clearSelect()
    .clearOrder()
    .countDistinct("properties.id as count");

  const rows = await query
    .orderBy("properties.created_at", "desc")
    .limit(limit)
    .offset((page - 1) * limit);

  return {
    properties: await attachPropertyImages(rows),
    pagination: {
      page,
      limit,
      total: Number(count),
      total_pages: Math.ceil(Number(count) / limit),
    },
  };
};

const listMyProperties = async (userId) => {
  const properties = await db("properties")
    .where({ owner_id: userId })
    .orderBy("created_at", "desc");
  return attachPropertyImages(properties);
};

const getProperty = async (id) => {
  const property = await db("properties")
    .innerJoin("lister_profiles", approvedListerJoin)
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
  if (property.owner_id !== userId) {
    throw new ApiError(403, "You can only manage your own listings.");
  }
  return property;
};

const assertVerifiedPublisher = (user) => {
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can manage listings.");
  }
};

const assertApprovedListerProfile = async (userId) => {
  const profile = await db("lister_profiles")
    .where({ user_id: userId })
    .first();

  if (!profile || profile.approval_status !== "approved") {
    throw new ApiError(
      403,
      "Your lister profile must be approved before you can publish a property."
    );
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
  const [property] = await db("properties")
    .insert({ ...payload, owner_id: user.id, status: "draft" })
    .returning("*");
  return property;
};

const updateProperty = async (id, user, data) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);
  const payload = serializePropertyJsonFields(data);
  const [property] = await db("properties")
    .where({ id })
    .update({ ...payload, updated_at: db.fn.now() })
    .returning("*");
  return property;
};

const updatePropertyStatus = async (id, user, status) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);

  if (status === "available") {
    await assertApprovedListerProfile(user.id);
  }

  const [property] = await db("properties")
    .where({ id })
    .update({ status, updated_at: db.fn.now() })
    .returning("*");
  return property;
};

const deleteProperty = async (id, user) => {
  assertVerifiedPublisher(user);
  await assertOwner(id, user.id);
  await db("properties")
    .where({ id })
    .update({ status: "deactivated", updated_at: db.fn.now() });
};

module.exports = {
  listProperties,
  listMyProperties,
  getProperty,
  createProperty,
  updateProperty,
  updatePropertyStatus,
  deleteProperty,
};
