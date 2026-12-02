const jwt = require("jsonwebtoken");

const db = require("../config/database");
const config = require("../config/environment");
const ApiError = require("../utils/ApiError");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new ApiError(401, "Authentication required.");
    }

    const token = authHeader.slice(7);
    let decoded;

    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (error) {
      throw new ApiError(401, "Invalid or expired token.");
    }

    const userId = decoded.sub;
    const tokenId = decoded.jti;

    if (!userId || !tokenId) {
      throw new ApiError(401, "Invalid authentication token.");
    }

    const session = await db("user_sessions")
      .where({
        user_id: userId,
        token_id: tokenId,
      })
      .whereNull("revoked_at")
      .where("expires_at", ">", db.fn.now())
      .first("id");

    if (!session) {
      throw new ApiError(401, "Session is invalid or has been revoked. Please log in again.");
    }

    const user = await db("users")
      .where({ id: userId })
      .select(
        "id",
        "first_name",
        "last_name",
        "email",
        "phone",
        "role",
        "verification_status",
        "is_active"
      )
      .first();

    if (!user || !user.is_active) {
      throw new ApiError(401, "Account not found or inactive.");
    }

    req.user = user;
    req.auth = { tokenId };
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = authenticate;
