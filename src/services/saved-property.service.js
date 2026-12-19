const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyImageService = require("./property-image.service");

const listSavedProperties = async (userId) => {
  const rows = await db("saved_properties")
    .join("properties", "saved_properties.property_id", "properties.id")
    .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
    .join("users", "properties.owner_id", "users.id")
    .where("saved_properties.user_id", userId)
    .where("properties.status", "available")
    .where("properties.availability_expires_at", ">", db.fn.now())
    .whereNotNull("properties.availability_confirmed_at")
    .where("users.is_active", true)
    .where("users.verification_status", "verified")
    .where("lister_profiles.approval_status", "approved")
    .select(
      "saved_properties.id as saved_property_id",
      "saved_properties.property_id",
      "saved_properties.created_at as saved_at",
      "properties.id",
      "properties.title",
      "properties.description",
      "properties.property_type",
      "properties.state",
      "properties.lga",
      "properties.area",
      "properties.city",
      "properties.neighbourhood",
      "properties.rent_amount",
      "properties.rent_period",
      "properties.bedrooms",
      "properties.bathrooms",
      "properties.toilets",
      "properties.parking_spaces",
      "properties.furnishing_status",
      "properties.is_serviced",
      "properties.is_shared",
      "properties.plot_size_sqm",
      "properties.property_reference",
      "properties.amenities",
      "properties.extra_fees",
      "properties.status",
      "properties.availability_confirmed_at",
      "properties.availability_expires_at",
      "properties.created_at",
      "properties.updated_at",
      "properties.published_at",
      "lister_profiles.id as lister_profile_id",
      "lister_profiles.display_name as lister_display_name",
      "lister_profiles.lister_type",
      "lister_profiles.business_name as lister_business_name",
      "lister_profiles.bio as lister_bio"
    )
    .orderBy("saved_properties.created_at", "desc");

  if (!rows.length) return [];

  const imagesByProperty = await propertyImageService.listImagesByPropertyIds(
    rows.map((row) => row.property_id)
  );

  return rows.map((row) => {
    const { saved_property_id, saved_at, property_id, ...property } = row;
    const images = imagesByProperty[property_id] || [];
    return {
      id: saved_property_id,
      property_id,
      saved_at,
      property: {
        ...property,
        images,
        photo_count: images.length,
        video_available: false,
      },
    };
  });
};

const saveProperty = async (userId, propertyId) => {
  const property = await db("properties")
    .join("lister_profiles", "properties.owner_id", "lister_profiles.user_id")
    .join("users", "properties.owner_id", "users.id")
    .where("properties.id", propertyId)
    .where("properties.status", "available")
    .where("properties.availability_expires_at", ">", db.fn.now())
    .whereNotNull("properties.availability_confirmed_at")
    .where("users.is_active", true)
    .where("users.verification_status", "verified")
    .where("lister_profiles.approval_status", "approved")
    .first("properties.id");

  if (!property) throw new ApiError(404, "Available property listing not found.");

  const existing = await db("saved_properties")
    .where({ user_id: userId, property_id: propertyId })
    .first("id");

  if (existing) throw new ApiError(409, "This property is already saved.");

  try {
    const [saved] = await db("saved_properties")
      .insert({ user_id: userId, property_id: propertyId })
      .returning(["id", "user_id", "property_id", "created_at"]);

    return {
      id: saved.id,
      property_id: saved.property_id,
      saved_at: saved.created_at,
    };
  } catch (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "This property is already saved.");
    }
    throw error;
  }
};

const removeSavedProperty = async (userId, propertyId) => {
  const deleted = await db("saved_properties")
    .where({ user_id: userId, property_id: propertyId })
    .del();

  if (!deleted) throw new ApiError(404, "Saved property not found.");
  return { property_id: propertyId, saved: false };
};

module.exports = { listSavedProperties, saveProperty, removeSavedProperty };
