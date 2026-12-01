const db = require('../config/database');

const ApiError = require('../utils/ApiError');

const SAFE_USER_COLUMNS = [
  'id',
  'firstName',
  'lastName',
  'email',
  'phone',
  'role',
  'verification_status',
  'is_active',
  'created_at',
  'updated_at',
];

const getProfile = async (userId) => {

  const user = await db('users')
    .select(SAFE_USER_COLUMNS)
    .where({ id: userId })
    .first();


  if (!user) {
    throw new ApiError('User not found', 404);
  }

  return user;
};


const updateUserProfile = async (userId, updates) => {

  const allowedUpdates = {};

  if (updates.firstName !== undefined) {
    allowedUpdates.firstName = updates.firstName.trim();
  }

if (updates.last_name !== undefined) {
    allowedUpdates.last_name = updates.last_name.trim();
  }

  if (updates.phone !== undefined) {
    allowedUpdates.phone = updates.phone.trim();
  }


  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError('Please provide full_name or phone to update', 400);
  }


  allowedUpdates.updated_at = db.fn.now();


  const [updatedUser] = await db('users')
    .where({ id: userId })
    .update(allowedUpdates)
    .returning(SAFE_USER_COLUMNS);

  
  if (!updatedUser) {
    throw new ApiError('User not found', 404);
  }

  return updatedUser;
};

module.exports = {
  getProfile,
  updateProfile,
};
