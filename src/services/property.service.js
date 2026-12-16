const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyImageService = require("./property-image.service");
const propertyAuthorizationService = require("./property-authorization.service");

const PUBLIC_PROPERTY_COLUMNS = [
  "properties.id", "properties.title", "properties.description",
  "properties.property_type", "properties.state", "properties.lga",
  "properties.area", "properties.city", "properties.neighbourhood", "properties.rent_amount", "properties.rent_period",
  "properties.bedrooms", "properties.bathrooms", "properties.toilets", "properties.parking_spaces", "properties.furnishing_status", "properties.is_serviced", "properties.is_shared", "properties.plot_size_sqm", "properties.property_reference", "properties.availability_confirmed_at", "properties.availability_expires_at", "properties.amenities",
  "properties.extra_fees", "properties.status",
  "properties.created_at", "properties.updated_at", "properties.published_at", "properties.views_count",
];
const PUBLIC_LISTER_COLUMNS = [
  "lister_profiles.id as lister_profile_id",
  "lister_profiles.display_name as lister_display_name",
  "lister_profiles.lister_type",
  "lister_profiles.business_name as lister_business_name",
  "lister_profiles.bio as lister_bio",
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
  .where("properties.availability_expires_at", ">", db.fn.now())
  .whereNotNull("properties.availability_confirmed_at")
  .where("users.is_active", true)
  .where("lister_profiles.approval_status", "approved")
  .where("users.verification_status", "verified");

const listProperties = async (filters) => {
  const { state, city, lga, area, neighbourhood, property_type, min_rent, max_rent, rent_period, bedrooms, min_bedrooms, max_bedrooms, bathrooms, toilets, parking_spaces, furnishing_status, is_serviced, is_shared, min_plot_size, max_plot_size, plot_size_unit = "sqm", min_plot_size_sqm, max_plot_size_sqm, amenities, keyword, reference, date_added, sort = "newest", page = 1, limit = 20 } = filters;
  const query = publicListingsQuery().select([...PUBLIC_PROPERTY_COLUMNS, ...PUBLIC_LISTER_COLUMNS]);
  if (state) query.whereILike("properties.state", state);
  if (city) query.whereILike("properties.city", `%${city}%`);
  if (lga) query.whereILike("properties.lga", lga);
  if (area) query.whereILike("properties.area", `%${area}%`);
  if (neighbourhood) query.whereILike("properties.neighbourhood", `%${neighbourhood}%`);
  if (property_type) query.whereILike("properties.property_type", property_type);
  if (rent_period) query.where("properties.rent_period", rent_period);
  if (min_rent !== undefined) query.where("properties.rent_amount", ">=", min_rent);
  if (max_rent !== undefined) query.where("properties.rent_amount", "<=", max_rent);
  const bedroomMinimum = min_bedrooms ?? bedrooms;
  if (bedroomMinimum !== undefined) query.where("properties.bedrooms", ">=", bedroomMinimum);
  if (max_bedrooms !== undefined) query.where("properties.bedrooms", "<=", max_bedrooms);
  if (bathrooms !== undefined) query.where("properties.bathrooms", ">=", bathrooms);
  if (toilets !== undefined) query.where("properties.toilets", ">=", toilets);
  if (parking_spaces !== undefined) query.where("properties.parking_spaces", ">=", parking_spaces);
  if (furnishing_status) query.where("properties.furnishing_status", furnishing_status);
  if (is_serviced !== undefined) query.where("properties.is_serviced", is_serviced);
  if (is_shared !== undefined) query.where("properties.is_shared", is_shared);
  const plotFactor = { sqm: 1, acres: 4046.8564224, hectares: 10000 }[plot_size_unit] || 1;
  const minPlot = min_plot_size ?? min_plot_size_sqm;
  const maxPlot = max_plot_size ?? max_plot_size_sqm;
  if (minPlot !== undefined) query.where("properties.plot_size_sqm", ">=", Number(minPlot) * plotFactor);
  if (maxPlot !== undefined) query.where("properties.plot_size_sqm", "<=", Number(maxPlot) * plotFactor);
  if (date_added) {
    const days = { today: 1, week: 7, month: 30 }[date_added];
    if (days) query.where("properties.published_at", ">=", db.raw("NOW() - (? * INTERVAL '1 day')", [days]));
  }
  if (reference) query.whereILike("properties.property_reference", `%${reference}%`);
  if (keyword) query.where((b) => b.whereILike("properties.title", `%${keyword}%`).orWhereILike("properties.description", `%${keyword}%`).orWhereILike("properties.area", `%${keyword}%`).orWhereILike("properties.neighbourhood", `%${keyword}%`));
  if (amenities) for (const a of (Array.isArray(amenities) ? amenities : [amenities])) query.whereRaw("properties.amenities @> ?::jsonb", [JSON.stringify([a])]);

  const countResult = await query.clone()
    .clearSelect()
    .clearOrder()
    .countDistinct({ total: "properties.id" })
    .first();
  const total = Number(countResult?.total ?? 0);

  const order = sort === "price_asc" ? ["properties.rent_amount","asc"] : sort === "price_desc" ? ["properties.rent_amount","desc"] : sort === "oldest" ? ["properties.published_at","asc"] : ["properties.published_at","desc"];
  const rows = await query.orderBy(order[0], order[1]).limit(limit).offset((page - 1) * limit);

  return {
    properties: await attachPropertyImages(rows).then((items) => items.map((item) => ({
      ...item,
      photo_count: item.images.length,
      video_available: false,
      move_in_cost: calculateMoveInCost(item.rent_amount, item.extra_fees),
    }))),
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
  await db("properties").where({ id }).increment("views_count", 1);
  property.views_count = Number(property.views_count || 0) + 1;
  const imagesByProperty = await propertyImageService.listImagesByPropertyIds([id]);

  // Keep the internal account foreign key out of the public property response.
  const { owner_id, ...publicProperty } = property;
  const images = imagesByProperty[id] || [];
  return { ...publicProperty, images, photo_count: images.length, video_available: false,
    move_in_cost: calculateMoveInCost(publicProperty.rent_amount, publicProperty.extra_fees) };
};


const getPropertyContact = async (id, user) => {
  if (!user || user.role !== "seeker") {
    throw new ApiError(403, "Only authenticated seekers can access advertiser contact details.");
  }
  const property = await db("properties")
    .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
    .join("users", "properties.owner_id", "users.id")
    .where("properties.id", id)
    .where("properties.status", "available")
    .where("properties.availability_expires_at", ">", db.fn.now())
    .whereNotNull("properties.availability_confirmed_at")
    .where("users.is_active", true)
    .where("users.verification_status", "verified")
    .where("lister_profiles.approval_status", "approved")
    .select(
      "properties.owner_id",
      "lister_profiles.display_name",
      "lister_profiles.contact_phone",
      "lister_profiles.whatsapp_phone",
      "lister_profiles.contact_email"
    )
    .first();
  if (!property) throw new ApiError(404, "Available property not found.");
  if (property.owner_id === user.id) throw new ApiError(422, "You cannot contact yourself about your own property.");
  const blocked = await db("user_blocks")
    .where({ blocker_id: user.id, blocked_id: property.owner_id })
    .first("id") || await db("user_blocks")
    .where({ blocker_id: property.owner_id, blocked_id: user.id })
    .first("id");
  if (blocked) throw new ApiError(403, "Contact is unavailable because one user has blocked the other.");
  return {
    advertiser_name: property.display_name,
    phone: property.contact_phone || null,
    whatsapp_phone: property.whatsapp_phone || null,
    email: property.contact_email || null,
  };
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

const normalizeFees = (fees = []) => {
  const seen = new Set();
  return fees.map((fee) => {
    const name = String(fee.name || "").trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) throw new ApiError(422, "Move-in fee names must be unique to prevent double-counting.");
    seen.add(key);
    const applicability = fee.applicability || (fee.status === "not_applicable" ? "not_applicable" : fee.amount != null ? "applicable" : "unknown");
    if (!["applicable", "not_applicable", "unknown"].includes(applicability)) throw new ApiError(422, "Invalid fee applicability.");
    const amountType = fee.amount_type || "fixed";
    if (!["fixed", "percentage"].includes(amountType)) throw new ApiError(422, "Fee amount_type must be fixed or percentage.");
    return { name, applicability, amount_type: amountType, amount: fee.amount == null ? null : Number(fee.amount),
      amount_confirmed: fee.amount_confirmed === true && fee.amount != null, description: fee.description || null };
  });
};
const calculateMoveInCost = (rentAmount, fees = []) => {
  let total = Number(rentAmount);
  let confirmed = true;
  const normalized = Array.isArray(fees) ? fees : [];
  for (const fee of normalized) {
    const applicability = fee.applicability || (fee.status === "not_applicable" ? "not_applicable" : fee.amount != null ? "applicable" : "unknown");
    if (applicability === "not_applicable") continue;
    if (applicability !== "applicable" || fee.amount_confirmed !== true || fee.amount == null) { confirmed = false; continue; }
    total += fee.amount_type === "percentage" ? Number(rentAmount) * Number(fee.amount) / 100 : Number(fee.amount);
  }
  return { currency: "NGN", rent_amount: Number(rentAmount), fees: normalized,
    total_amount: confirmed ? Number(total.toFixed(2)) : null, total_status: confirmed ? "confirmed" : "unconfirmed" };
};
const serializePropertyJsonFields = (data) => {
  const payload = { ...data };
  if (payload.plot_size !== undefined) {
    const factor = { sqm: 1, acres: 4046.8564224, hectares: 10000 }[payload.plot_size_unit || "sqm"];
    if (!factor) throw new ApiError(422, "plot_size_unit must be sqm, acres or hectares.");
    payload.plot_size_sqm = Number(payload.plot_size) * factor;
    delete payload.plot_size;
    delete payload.plot_size_unit;
  } else if (payload.plot_size_unit !== undefined) {
    delete payload.plot_size_unit;
  }
  if (Array.isArray(payload.amenities)) payload.amenities = JSON.stringify(payload.amenities);
  if (Array.isArray(payload.extra_fees)) payload.extra_fees = JSON.stringify(normalizeFees(payload.extra_fees));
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
    const statusUpdate = { status, updated_at: trx.fn.now() };
    if (status === "available") statusUpdate.published_at = existing.published_at || trx.fn.now();
    const [property] = await trx("properties").where({ id })
      .update(statusUpdate).returning("*");
    await trx("property_status_history").insert({
      property_id: id,
      changed_by: user.id,
      previous_status: existing.status,
      new_status: status,
    });
    return property;
  });
};

const confirmAvailability = async (id, user) => {
  assertVerifiedPublisher(user);
  const property = await propertyAuthorizationService.assertCanManageProperty(id, user);
  if (property.status !== "available") throw new ApiError(422, "Only available listings can be reconfirmed.");
  await assertApprovedLister(user.id);
  return db.transaction(async (trx) => {
    const [updated] = await trx("properties").where({id}).update({
      availability_confirmed_at: trx.fn.now(),
      availability_expires_at: trx.raw("NOW() + INTERVAL '30 days'"),
      updated_at: trx.fn.now(),
    }).returning("*");
    await trx("property_availability_history").insert({
      property_id: id, confirmed_by: user.id, confirmed_at: trx.fn.now(),
      expires_at: trx.raw("NOW() + INTERVAL '30 days'"),
    });
    return updated;
  });
};

const deleteProperty = async (id, user) => {
  assertVerifiedPublisher(user);
  await propertyAuthorizationService.assertCanManageProperty(id, user);
  await db("properties").where({ id })
    .update({ status: "deactivated", updated_at: db.fn.now() });
};

module.exports = { listProperties, listMyProperties, getProperty, getPropertyContact, createProperty, updateProperty, updatePropertyStatus, confirmAvailability, deleteProperty, calculateMoveInCost };
