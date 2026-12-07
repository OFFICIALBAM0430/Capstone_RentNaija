const { randomUUID } = require("crypto");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const listDuplicatePhotoFlags = async ({ detection_status, review_status, page = 1, limit = 20 } = {}) => {
  const applyFilters = (query) => {
    if (detection_status) query.where("checks.detection_status", detection_status);
    if (review_status) query.where("checks.review_status", review_status);
    return query;
  };

  const count = await applyFilters(db("duplicate_photo_checks as checks"))
    .count({ total: "checks.id" }).first();
  const total = Number(count?.total || 0);

  const flags = await applyFilters(
    db("duplicate_photo_checks as checks")
      .join("property_images as images", "checks.image_id", "images.id")
      .join("properties", "images.property_id", "properties.id")
      .select(
        "checks.id", "checks.detection_status", "checks.review_status",
        "checks.failure_reason", "checks.created_at", "checks.updated_at",
        "images.id as image_id", "images.url as image_url",
        "images.property_id", "properties.title as property_title",
        "properties.property_reference"
      )
  ).orderBy("checks.created_at", "desc")
    .limit(limit).offset((page - 1) * limit);

  const ids = flags.map((flag) => flag.id);
  const matchCounts = ids.length
    ? await db("duplicate_photo_matches").whereIn("check_id", ids)
      .select("check_id").count({ total: "id" }).groupBy("check_id")
    : [];
  const countsByCheck = Object.fromEntries(matchCounts.map((row) => [row.check_id, Number(row.total)]));

  return {
    flags: flags.map((flag) => ({ ...flag, match_count: countsByCheck[flag.id] || 0 })),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
};

const getDuplicatePhotoFlag = async (id) => {
  const check = await db("duplicate_photo_checks as checks")
    .join("property_images as images", "checks.image_id", "images.id")
    .join("properties", "images.property_id", "properties.id")
    .select(
      "checks.*", "images.url as image_url", "images.public_id as image_public_id",
      "images.property_id", "properties.title as property_title",
      "properties.property_reference", "properties.status as property_status"
    )
    .where("checks.id", id).first();

  if (!check) throw new ApiError(404, "Duplicate photo review record not found.");

  const matches = await db("duplicate_photo_matches as matches")
    .join("property_images as images", "matches.matched_image_id", "images.id")
    .join("properties", "images.property_id", "properties.id")
    .select(
      "images.id as image_id", "images.url as image_url",
      "images.property_id", "properties.title as property_title",
      "properties.property_reference", "properties.status as property_status",
      "matches.similarity_score", "matches.created_at as matched_at"
    )
    .where("matches.check_id", id)
    .orderBy("matches.similarity_score", "desc");

  return { ...check, matches, advisory_only: true };
};

const reviewDuplicatePhotoFlag = async (id, adminId, { review_status, admin_notes }) => {
  return db.transaction(async (trx) => {
    const check = await trx("duplicate_photo_checks").where({ id }).forUpdate().first();
    if (!check) throw new ApiError(404, "Duplicate photo review record not found.");
    if (check.detection_status !== "completed") {
      throw new ApiError(409, "Only completed duplicate-photo checks can be reviewed.");
    }

    const [updated] = await trx("duplicate_photo_checks").where({ id }).update({
      review_status,
      reviewed_by: adminId,
      admin_notes: admin_notes || null,
      reviewed_at: trx.fn.now(),
      updated_at: trx.fn.now(),
    }).returning([
      "id", "image_id", "detection_status", "review_status",
      "reviewed_by", "admin_notes", "reviewed_at", "updated_at",
    ]);

    return updated;
  });
};

module.exports = { listDuplicatePhotoFlags, getDuplicatePhotoFlag, reviewDuplicatePhotoFlag };
