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

const uploadPropertyImages = async (propertyId, user, files) => {
  const property = await db("properties").where({ id: propertyId }).first();
  if (!property) throw new ApiError(404, "Property not found.");
  if (property.owner_id !== user.id) throw new ApiError(403, "You can only upload photos to your own listings.");
  if (!["landlord", "agent"].includes(user.role) || user.verification_status !== "verified") {
    throw new ApiError(403, "Only verified landlords and authorised agents can upload property photos.");
  }
  const uploaded = [];
  try {
    for (const file of files) {
      const result = await uploadToCloudinary(file, propertyId);
      const record = {
        id: randomUUID(),
        property_id: propertyId,
        url: result.secure_url,
        public_id: result.public_id,
        format: result.format,
        bytes: result.bytes,
        width: result.width || null,
        height: result.height || null,
      };
      await db("property_images").insert(record);
      uploaded.push(record);
    }
    return uploaded;
  } catch (error) {
    await Promise.all(uploaded.map((image) => cloudinary.uploader.destroy(image.public_id).catch(() => null)));
    await db("property_images").whereIn("id", uploaded.map((image) => image.id)).del().catch(() => null);
    throw new ApiError(502, "Property photo upload failed. Please try again.");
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

module.exports = { uploadPropertyImages, listImagesByPropertyIds };