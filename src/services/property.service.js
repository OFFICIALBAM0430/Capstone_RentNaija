const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyImageService = require("./property-image.service");
const propertyAuthorizationService = require("./property-authorization.service");

const PUBLIC_PROPERTY_COLUMNS = [
  "properties.id", "properties.title", "properties.description",
  "properties.property_type", "properties.state", "properties.lga",
  "properties.area", "properties.rent_amount", "properties.rent_period",
  "properties.bedrooms", "properties.bathrooms", "properties.amenities",
  "properties.extra_fees", "properties.status",
  "properties.created_at", "properties.updated_at",
];
const PUBLIC_LISTER_COLUMNS = [
  "lister_profiles.id as lister_profile_id",
  "lister_profiles.display_name as lister_display_name",
  "lister_profiles.lister_type",
  "lister_profiles.business_name as lister_business_name",
  "lister_profiles.bio as lister_bio",
  "lister_profiles.contact_phone as lister_contact_phone",
  "lister_profiles.contact_email as lister_contact_email",
];

const attachPropertyImages = async (properties) => {
  if (!properties.length) return properties;
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds(
    properties.map((property) => property.id)
  );
  return properties.map((property) => ({ ...property, images: imagesByProperty[property.id] || [] }));
};

const publicListingsQuery = () => db("properties")
  .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
  .join("users", "properties.owner_id", "users.id")
  .where("properties.status", "available")
  .where("lister_profiles.approval_status", "approved")
  .where("users.verification_status", "verified");

const listProperties = async (filters) => {
  const { state, lga, area, property_type, min_rent, max_rent, bedrooms, bathrooms, page = 1, limit = 20 } = filters;
  const query = publicListingsQuery().select([...PUBLIC_PROPERTY_COLUMNS, ...PUBLIC_LISTER_COLUMNS]);
  if (state) query.whereILike("properties.state", state);
  if (lga) query.whereILike("properties.lga", lga);
  if (area) query.whereILike("properties.area", `%${area}%`);
  if (property_type) query.whereILike("properties.property_type", property_type);
  if (min_rent !== undefined) query.where("properties.rent_amount", ">=", min_rent);
  if (max_rent !== undefined) query.where("properties.rent_amount", "<=", max_rent);
  if (bedrooms !== undefined) query.where("properties.bedrooms", ">=", bedrooms);
  if (bathrooms !== undefined) query.where("properties.bathrooms", ">=", bathrooms);

  const countResult = await query.clone()
    .clearSelect()
    .clearOrder()
    .countDistinct({ total: "properties.id" })
    .first();
  const total = Number(countResult?.total ?? 0);

  const rows = await query.orderBy("properties.created_at", "desc")
    .limit(limit).offset((page - 1) * limit);

  return {
    properties: await attachPropertyImages(rows),
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
};

const listMyProperties = async (userOrId) => {
  if (typeof userOrId === "string") {
    const owned = await db("properties").where({ owner_id: userOrId }).orderBy("created_at", "desc");
    return attachPropertyImages(owned);
  }
  const user = userOrId;
  if (!user?.id) throw new ApiError(401, "Authentication required.");
  const delegatedIds = user.role === "agent"
    ? await propertyAuthorizationService.listAuthorizedPropertyIds(user.id)
    : [];
  const properties = await db("properties")
    .where((builder) => builder.where({ owner_id: user.id }).orWhereIn("id", delegatedIds))
    .orderBy("created_at", "desc");
  return attachPropertyImages(properties);
};

const getProperty = async (id) => {
  const property = await publicListingsQuery()
    .select("properties.*", ...PUBLIC_LISTER_COLUMNS)
    .where("properties.id", id)
    .first();
  if (!property) throw new ApiError(404, "Property not found.");
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds([id]);

  // Keep the internal account foreign key out of the public property response.
  const { owner_id, ...publicProperty } = property;
  return { ...publicProperty, images: imagesByProperty[id] || [] };
};

const assertOwner = async (id, userId) => {
  const property = await db("properties").where({ id }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  if (property.owner_id !== userId) throw new ApiError(403, "You can only manage your own listings.");
  return property;
};

const assertVerifiedPublisher = (user) => {
  if (!user || !["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can manage listings.");
  }
};

const assertApprovedLister = async (userId) => {
  const profile = await db("lister_profiles")
    .where({ user_id: userId, approval_status: "approved" }).first();
  if (!profile) throw new ApiError(403, "Your lister profile must be approved before publishing a property.");
  return profile;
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
    .insert({ ...payload, owner_id: user.id, status: "draft" }).returning("*");
  return property;
};

const updateProperty = async (id, user, data) => {
  assertVerifiedPublisher(user);
  await propertyAuthorizationService.assertCanManageProperty(id, user);
  const payload = serializePropertyJsonFields(data);
  const [property] = await db("properties").where({ id })
    .update({ ...payload, updated_at: db.fn.now() }).returning("*");
  return property;
};

const ALLOWED_STATUS_TRANSITIONS = {
  draft: ["available", "unavailable", "deactivated"],
  available: ["unavailable", "rented", "deactivated"],
  unavailable: ["available", "rented", "deactivated"],
  rented: ["available", "unavailable", "deactivated"],
  deactivated: [],
};

const updatePropertyStatus = async (id, user, status) => {
  assertVerifiedPublisher(user);
  const existing = await propertyAuthorizationService.assertCanManageProperty(id, user);
  if (!ALLOWED_STATUS_TRANSITIONS[existing.status]?.includes(status)) {
    throw new ApiError(422, `Cannot change a ${existing.status} listing to ${status}.`);
  }
  if (status === "available") await assertApprovedLister(user.id);
  return db.transaction(async (trx) => {
    const [property] = await trx("properties").where({ id })
      .update({ status, updated_at: trx.fn.now() }).returning("*");
    await trx("property_status_history").insert({
      property_id: id,
      changed_by: user.id,
      previous_status: existing.status,
      new_status: status,
    });
    return property;
  });
};

const deleteProperty = async (id, user) => {
  assertVerifiedPublisher(user);
  await propertyAuthorizationService.assertCanManageProperty(id, user);
  await db("properties").where({ id })
    .update({ status: "deactivated", updated_at: db.fn.now() });
};

module.exports = { listProperties, listMyProperties, getProperty, createProperty, updateProperty, updatePropertyStatus, deleteProperty };
