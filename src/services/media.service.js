const { Readable } = require("stream");
const cloudinary = require("../config/cloudinary");

const uploadSingleImage = (file) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "rentnaija/properties",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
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

const uploadPropertyImages = async (files) => {
  if (!files || files.length === 0) {
    return [];
  }

  return Promise.all(files.map(uploadSingleImage));
};

const deletePropertyImage = async (publicId) => {
  return cloudinary.uploader.destroy(publicId);
};

module.exports = {
  uploadPropertyImages,
  deletePropertyImage,
};
