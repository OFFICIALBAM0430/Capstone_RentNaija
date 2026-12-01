
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const SAFE_USER_COLUMNS = [
  "id",
  "first_name",
  "last_name",
  "email",
  "phone",
  "role",
  "verification_status",
  "is_active",
  "created_at",
  "updated_at",
];

const getProfile = async (userId) => {
  const user = await db("users")
    .select(SAFE_USER_COLUMNS)
    .where({ id: userId })
    .first();

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  return user;
};

const updateUserProfile = async (userId, updates) => {
  const allowedUpdates = {};

  if (updates.first_name !== undefined) {
    allowedUpdates.first_name = updates.first_name.trim();
  }

  if (updates.last_name !== undefined) {
    allowedUpdates.last_name = updates.last_name.trim();
  }

  if (updates.phone !== undefined) {
    allowedUpdates.phone = updates.phone.trim();
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError(
      400,
      "Provide at least one valid profile field to update."
    );
  }

  allowedUpdates.updated_at = db.fn.now();

  const [updatedUser] = await db("users")
    .where({ id: userId })
    .update(allowedUpdates)
    .returning(SAFE_USER_COLUMNS);

  if (!updatedUser) {
    throw new ApiError(404, "User not found.");
  }

  return updatedUser;
};

module.exports = {
  getProfile,
  updateUserProfile,
};
