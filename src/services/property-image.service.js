const { randomUUID } = require("crypto");
const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");
const propertyAuthorizationService = require("./property-authorization.service");
const duplicatePhotoReviewService = require("./duplicate-photo-review.service");

const uploadToCloudinary = (file, propertyId) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({
    folder: `rentnaija/properties/${propertyId}`,
    resource_type: "image",
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
  }, (error, result) => error ? reject(error) : resolve(result));
  Readable.from(file.buffer).pipe(stream);
});

const uploadPropertyImages = async (propertyId, user, files = []) => {
  await propertyAuthorizationService.assertCanManageProperty(propertyId, user);
  if (!files.length) throw new ApiError(400, "At least one property image is required.");

  const uploaded = [];
  try {
    for (const file of files) {
      const result = await uploadToCloudinary(file, propertyId);
      const record = {
        id: randomUUID(), property_id: propertyId, url: result.secure_url,
        public_id: result.public_id, format: result.format, bytes: result.bytes,
        width: result.width || null, height: result.height || null,
      };
      uploaded.push(record);
      await db("property_images").insert(record);

      // Best-effort advisory detection. A FastAPI outage must not fail the upload.
      try {
        await duplicatePhotoReviewService.detectDuplicatePhoto(record, file);
      } catch (error) {
        // Detection failures are isolated from the core property-image upload flow.
      }
    }
    return uploaded;
  } catch (error) {
    await Promise.all(uploaded.map((image) => cloudinary.uploader.destroy(image.public_id).catch(() => null)));
    await db("property_images").whereIn("id", uploaded.map((image) => image.id)).del().catch(() => null);
    throw new ApiError(502, "Property photo upload failed. Uploaded files were rolled back; please try again.");
  }
};

const listImagesByPropertyIds = async (propertyIds) => {
  if (!propertyIds.length) return {};
  const rows = await db("property_images").whereIn("property_id", propertyIds).orderBy("created_at", "asc");
  return rows.reduce((grouped, row) => {
    (grouped[row.property_id] ||= []).push(row);
    return grouped;
  }, {});
};

const deletePropertyImage = async (propertyId, imageId, user) => {
  await propertyAuthorizationService.assertCanManageProperty(propertyId, user);
  const image = await db("property_images").where({ id: imageId, property_id: propertyId }).first();
  if (!image) throw new ApiError(404, "Property image not found.");
  await db("property_images").where({ id: imageId, property_id: propertyId }).del();
  try {
    await cloudinary.uploader.destroy(image.public_id);
  } catch (error) {
    // The deleted metadata prevents serving the image; remote cleanup can be retried separately.
  }
  return { id: image.id };
};

module.exports = { uploadPropertyImages, listImagesByPropertyIds, deletePropertyImage };
