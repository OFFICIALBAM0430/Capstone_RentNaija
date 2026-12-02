const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("crypto");

const db = require("../config/database");
const config = require("../config/environment");
const ApiError = require("../utils/ApiError");

const SALT_ROUNDS = 12;
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";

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

const issueSessionToken = async (trx, user) => {
  const tokenId = randomUUID();
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expiresIn,
      jwtid: tokenId,
    }
  );
  const decoded = jwt.decode(token);

  await trx("user_sessions").insert({
    user_id: user.id,
    token_id: tokenId,
    expires_at: new Date(decoded.exp * 1000),
  });

  return token;
};

const register = async ({
  first_name,
  last_name,
  email,
  phone,
  password,
  role = "seeker",
}) => {
  const cleanEmail = email.trim().toLowerCase();
  const allowedRoles = ["seeker", "landlord", "agent"];

  if (!allowedRoles.includes(role)) {
    throw new ApiError(400, "Invalid registration role.");
  }

  const existingUser = await db("users")
    .where({ email: cleanEmail })
    .first();

  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    return await db.transaction(async (trx) => {
      const [newUser] = await trx("users")
        .insert({
          first_name: first_name.trim(),
          last_name: last_name.trim(),
          email: cleanEmail,
          phone: phone.trim(),
          password_hash: passwordHash,
          role,
          verification_status: "unverified",
          is_active: true,
        })
        .returning(SAFE_USER_COLUMNS);

      const token = await issueSessionToken(trx, newUser);

      return { user: newUser, token };
    });
  } catch (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "An account with this email already exists.");
    }
    throw error;
  }
};

const login = async ({ email, password }) => {
  const cleanEmail = email.trim().toLowerCase();
  const user = await db("users").where({ email: cleanEmail }).first();

  if (!user) {
    throw new ApiError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);

  if (!passwordMatches || !user.is_active) {
    throw new ApiError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const safeUser = {};
  for (const column of SAFE_USER_COLUMNS) {
    safeUser[column] = user[column];
  }

  const token = await db.transaction((trx) => issueSessionToken(trx, user));

  return { user: safeUser, token };
};

const logout = async ({ userId, tokenId }) => {
  await db("user_sessions")
    .where({ user_id: userId, token_id: tokenId })
    .whereNull("revoked_at")
    .update({ revoked_at: db.fn.now() });
};

module.exports = {
  register,
  login,
  logout,
};
