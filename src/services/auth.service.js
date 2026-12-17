const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { randomUUID, randomBytes, createHash } = require("crypto");

const db = require("../config/database");
const config = require("../config/environment");
const ApiError = require("../utils/ApiError");
const emailService = require("./email.service");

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


const requestPasswordReset = async ({ email }) => {
  const cleanEmail = email.trim().toLowerCase();
  const user = await db("users").where({ email: cleanEmail }).first();

  // Keep the public response identical for known and unknown email addresses.
  if (!user || !user.is_active) return;

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  const frontendUrl = config.email.frontendUrl;

  if (!frontendUrl) {
    console.error("Password reset email not sent: FRONTEND_URL is not configured.");
    return;
  }

  await db.transaction(async (trx) => {
    await trx("password_reset_tokens")
      .where({ user_id: user.id })
      .whereNull("used_at")
      .update({ used_at: db.fn.now() });

    await trx("password_reset_tokens").insert({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
    });
  });

  const resetUrl = `${frontendUrl.replace(/\/$/, "")}/reset-password?token=${rawToken}`;

  try {
    await emailService.sendPasswordResetEmail({
      email: user.email,
      firstName: user.first_name,
      resetUrl,
    });
  } catch (error) {
    await db("password_reset_tokens").where({ token_hash: tokenHash }).del();
    console.error("Password reset email delivery failed:", error.message);
  }
};

const resetPassword = async ({ token, new_password }) => {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const passwordHash = await bcrypt.hash(new_password, SALT_ROUNDS);

  await db.transaction(async (trx) => {
    const resetRecord = await trx("password_reset_tokens")
      .where({ token_hash: tokenHash })
      .whereNull("used_at")
      .where("expires_at", ">", new Date())
      .forUpdate()
      .first();

    if (!resetRecord) {
      throw new ApiError(400, "Password reset link is invalid or has expired.");
    }

    const updated = await trx("password_reset_tokens")
      .where({ id: resetRecord.id })
      .whereNull("used_at")
      .update({ used_at: db.fn.now() });

    if (!updated) {
      throw new ApiError(400, "Password reset link is invalid or has expired.");
    }

    await trx("users")
      .where({ id: resetRecord.user_id })
      .update({ password_hash: passwordHash, updated_at: db.fn.now() });

    await trx("user_sessions")
      .where({ user_id: resetRecord.user_id })
      .whereNull("revoked_at")
      .update({ revoked_at: db.fn.now() });

    await trx("password_reset_tokens")
      .where({ user_id: resetRecord.user_id })
      .whereNull("used_at")
      .update({ used_at: db.fn.now() });
  });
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
  requestPasswordReset,
  resetPassword,
};
