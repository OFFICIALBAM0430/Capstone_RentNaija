const { randomUUID } = require("crypto");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const HAMMING_DISTANCE_THRESHOLD = 22;
const MAX_MATCHES = 10;

const listDuplicatePhotoFlags = async ({ detection_status, review_status, page = 1, limit = 20 } = {}) => {
  const applyFilters = (query) => {
    if (detection_status) query.where("checks.detection_status", detection_status);
    if (review_status) query.where("checks.review_status", review_status);
    // The review queue should contain actual potential matches, not every clean upload.
    if (detection_status !== "failed") {
      query.whereExists(function () {
        this.select(db.raw("1"))
          .from("duplicate_photo_matches as queue_matches")
          .whereRaw("queue_matches.check_id = checks.id");
      });
    }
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
        "images.property_id", "properties.title as property_title"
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
      "properties.status as property_status"
    )
    .where("checks.id", id).first();

  if (!check) throw new ApiError(404, "Duplicate photo review record not found.");

  const matches = await db("duplicate_photo_matches as matches")
    .join("property_images as images", "matches.matched_image_id", "images.id")
    .join("properties", "images.property_id", "properties.id")
    .select(
      "images.id as image_id", "images.url as image_url",
      "images.property_id", "properties.title as property_title",
      "properties.status as property_status", "matches.hamming_distance",
      "matches.classification", "matches.created_at as matched_at"
    )
    .where("matches.check_id", id)
    .orderBy("matches.hamming_distance", "asc");

  return {
    ...check,
    matches: matches.map((match) => ({
      ...match,
      similarity_indicator: Number(((64 - match.hamming_distance) / 64).toFixed(4)),
    })),
    advisory_only: true,
    threshold: HAMMING_DISTANCE_THRESHOLD,
  };
};

/**
 * Calls the optional FastAPI pHash service for an already-persisted property image.
 * The UUID is carried as the uploaded filename because the agreed API currently
 * accepts only one multipart field: "image".
 */
const detectDuplicatePhoto = async (image, file) => {
  const serviceUrl = process.env.DUPLICATE_DETECTION_URL;
  if (!serviceUrl) return { skipped: true, reason: "Duplicate detection service is not configured." };

  const checkId = randomUUID();
  await db("duplicate_photo_checks").insert({
    id: checkId,
    image_id: image.id,
    detection_status: "pending",
    review_status: "pending",
  });

  try {
    if (typeof fetch !== "function" || typeof FormData !== "function" || typeof Blob !== "function") {
      throw new Error("Node.js fetch, FormData and Blob APIs are required for duplicate detection.");
    }

    const form = new FormData();
    const extension = (image.format || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    form.append("image", new Blob([file.buffer], { type: file.mimetype || "application/octet-stream" }), `${image.id}.${extension}`);

    const apiKey = process.env.DUPLICATE_DETECTION_API_KEY;
    if (!apiKey) {
      throw new Error("Duplicate detection API key is not configured.");
    }
    const headers = { "x-api-key": apiKey };

    const timeoutMs = Math.min(Math.max(Number(process.env.DUPLICATE_DETECTION_TIMEOUT_MS) || 8000, 1000), 20000);
    const response = await fetch(`${serviceUrl.replace(/\/$/, "")}/search-duplicates`, {
      method: "POST",
      headers,
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) throw new Error(`Duplicate detection service returned HTTP ${response.status}.`);
    const payload = await response.json();
    if (!payload || payload.success !== true || !Array.isArray(payload.matches)) {
      throw new Error("Duplicate detection service returned an invalid response.");
    }

    const matches = payload.matches.slice(0, MAX_MATCHES);
    const normalizedMatches = matches.map((match) => {
      const distance = Number(match.hamming_distance);
      if (!match.image_id || !Number.isInteger(distance) || distance < 0 || distance > 64) {
        throw new Error("Duplicate detection response contains an invalid match.");
      }
      if (distance > HAMMING_DISTANCE_THRESHOLD) {
        throw new Error("Duplicate detection returned a match outside the agreed threshold.");
      }
      return {
        id: randomUUID(),
        check_id: checkId,
        matched_image_id: match.image_id,
        hamming_distance: distance,
        classification: String(match.classification || "potential_duplicate").slice(0, 50),
      };
    }).filter((match) => match.matched_image_id !== image.id);

    await db.transaction(async (trx) => {
      if (normalizedMatches.length) {
        await trx("duplicate_photo_matches").insert(normalizedMatches)
          .onConflict(["check_id", "matched_image_id"]).ignore();
      }
      await trx("duplicate_photo_checks").where({ id: checkId }).update({
        detection_status: "completed",
        failure_reason: null,
        updated_at: trx.fn.now(),
      });
    });

    return { check_id: checkId, match_count: normalizedMatches.length };
  } catch (error) {
    await db("duplicate_photo_checks").where({ id: checkId }).update({
      detection_status: "failed",
      failure_reason: String(error.message || "Duplicate detection failed.").slice(0, 1000),
      updated_at: db.fn.now(),
    }).catch(() => null);
    // Detection is advisory and must never roll back a successful property image upload.
    return { check_id: checkId, failed: true };
  }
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

module.exports = {
  listDuplicatePhotoFlags,
  getDuplicatePhotoFlag,
  detectDuplicatePhoto,
  reviewDuplicatePhotoFlag,
};
