const jwt = require("jsonwebtoken");
const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new ApiError(401, "Authentication required.");
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      throw new ApiError(401, "Invalid or expired token.");
    }

    const userId = decoded.userId || decoded.id || decoded.sub;

    if (!userId) {
      throw new ApiError(401, "Invalid authentication token.");
    }

    const user = await db("users")
      .where({ id: userId })
      .select("id", "name", "email", "role", "is_active")
      .first();

    if (!user || !user.is_active) {
      throw new ApiError(401, "Account not found or inactive.");
    }

    req.user = user;

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = authenticate;
