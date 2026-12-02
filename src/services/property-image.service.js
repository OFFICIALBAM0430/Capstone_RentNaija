const { randomUUID } = require("crypto");
const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const uploadToCloudinary = (file, propertyId) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `rentnaija/properties/${propertyId}`,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result || !result.public_id || !result.secure_url) {
          return reject(new Error("Cloudinary returned an incomplete image response."));
        }
        resolve(result);
      }
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });

const uploadPropertyImages = async (propertyId, user, files) => {
  const property = await db("properties").where({ id: propertyId }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  if (property.owner_id !== user.id) {
    throw new ApiError(403, "You can only upload photos to your own listings.");
  }
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can upload property photos.");
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, "At least one property image is required.");
  }

  const uploadedAssets = [];
  try {
    // Upload every asset first, then persist metadata in one database transaction.
    // If any upload or insert fails, remove all assets uploaded in this request.
    for (const file of files) {
      const result = await uploadToCloudinary(file, propertyId);
      uploadedAssets.push({
        id: randomUUID(),
        property_id: propertyId,
        url: result.secure_url,
        public_id: result.public_id,
        format: result.format || null,
        bytes: result.bytes || null,
        width: result.width || null,
        height: result.height || null,
      });
    }

    await db.transaction(async (trx) => {
      await trx("property_images").insert(uploadedAssets);
    });

    return uploadedAssets;
  } catch (error) {
    await Promise.allSettled(
      uploadedAssets.map((asset) =>
        cloudinary.uploader.destroy(asset.public_id, { resource_type: "image" })
      )
    );
    throw new ApiError(502, "Property photo upload failed. Please try again.");
  }
};

const listImagesByPropertyIds = async (propertyIds) => {
  if (!Array.isArray(propertyIds) || propertyIds.length === 0) return {};
  const rows = await db("property_images")
    .whereIn("property_id", propertyIds)
    .orderBy("created_at", "asc");

  return rows.reduce((grouped, row) => {
    (grouped[row.property_id] ||= []).push(row);
    return grouped;
  }, {});
};

module.exports = { uploadPropertyImages, listImagesByPropertyIds };
