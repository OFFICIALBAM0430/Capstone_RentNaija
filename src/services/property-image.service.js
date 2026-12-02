const { randomUUID } = require("crypto");
const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const uploadToCloudinary = (file, propertyId) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream({
    folder: `rentnaija/properties/${propertyId}`,
    resource_type: "image",
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
  }, (error, result) => error ? reject(error) : resolve(result));
  Readable.from(file.buffer).pipe(stream);
});

const assertImageManager = (user, property) => {
  if (property.owner_id !== user.id) throw new ApiError(403, "You can only manage photos for your own listings.");
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can manage property photos.");
  }
};

const uploadPropertyImages = async (propertyId, user, files = []) => {
  const property = await db("properties").where({ id: propertyId }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  assertImageManager(user, property);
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
      // Track the remote asset before inserting metadata, so DB failures roll it back too.
      uploaded.push(record);
      await db("property_images").insert(record);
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
  const property = await db("properties").where({ id: propertyId }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  assertImageManager(user, property);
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
