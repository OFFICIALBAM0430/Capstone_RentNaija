const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const blockUser = async (blockerId, blockedUserId) => {
  if (blockerId === blockedUserId) {
    throw new ApiError(422, "You cannot block your own account.");
  }

  const target = await db("users")
    .where({ id: blockedUserId, is_active: true })
    .first("id");

  if (!target) throw new ApiError(404, "Active user not found.");

  const existing = await db("user_blocks")
    .where({ blocker_id: blockerId, blocked_id: blockedUserId })
    .first("id");

  if (existing) {
    throw new ApiError(409, "You have already blocked this user.");
  }

  const [block] = await db("user_blocks")
    .insert({ blocker_id: blockerId, blocked_id: blockedUserId })
    .returning(["id", "blocker_id", "blocked_id", "created_at"]);

  return block;
};

const listBlockedUsers = async (blockerId) => {
  return db("user_blocks")
    .join("users", "user_blocks.blocked_id", "users.id")
    .where("user_blocks.blocker_id", blockerId)
    .select(
      "user_blocks.id",
      "users.id as user_id",
      "users.first_name",
      "users.last_name",
      "user_blocks.created_at"
    )
    .orderBy("user_blocks.created_at", "desc");
};

const unblockUser = async (blockerId, blockedUserId) => {
  const deleted = await db("user_blocks")
    .where({ blocker_id: blockerId, blocked_id: blockedUserId })
    .del();

  if (!deleted) throw new ApiError(404, "Block relationship not found.");
  return { blocked_user_id: blockedUserId, unblocked: true };
};

module.exports = { blockUser, listBlockedUsers, unblockUser };
