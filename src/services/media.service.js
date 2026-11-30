const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");

const uploadSingleImage = (file) => {
  return new Promise((resolve, reject) => {
    if (!file || !Buffer.isBuffer(file.buffer)) {
      return reject(new Error("Invalid image file."));
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "rentnaija/properties",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result || !result.public_id || !result.secure_url) {
          return reject(new Error("Cloudinary returned an invalid upload result."));
        }

        resolve({
          public_id: result.public_id,
          image_url: result.secure_url,
        });
      }
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

const deletePropertyImage = async (publicId) => {
  if (!publicId) {
    throw new Error("Image public ID is required.");
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
  });
};

const uploadPropertyImages = async (files) => {
  if (!files || files.length === 0) {
    return [];
  }

  const uploadedImages = [];

  try {
    // Sequential uploads make cleanup predictable if one fails.
    for (const file of files) {
      const uploaded = await uploadSingleImage(file);
      uploadedImages.push(uploaded);
    }

    return uploadedImages;
  } catch (error) {
    // Remove images uploaded successfully before the failure.
    await Promise.allSettled(
      uploadedImages.map((image) =>
        deletePropertyImage(image.public_id)
      )
    );

    throw error;
  }
};

module.exports = {
  uploadPropertyImages,
  deletePropertyImage,
};
