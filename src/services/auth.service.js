
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const db = require("../config/database");
const config = require("../config/environment");
const ApiError = require("../utils/ApiError");

const SALT_ROUNDS = 12;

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

const generateToken = (user) => {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expiresIn,
    }
  );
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

  let newUser;

  try {
    [newUser] = await db("users")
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
  } catch (error) {
    
    if (error.code === "23505") {
      throw new ApiError(409, "An account with this email already exists.");
    }

    throw error;
  }

  const token = generateToken(newUser);

  return {
    user: newUser,
    token,
  };
};

const login = async ({ email, password }) => {
  const cleanEmail = email.trim().toLowerCase();

  const user = await db("users")
    .where({ email: cleanEmail })
    .first();


  if (!user) {
    throw new ApiError(401, "Invalid email or password.");
  }

  if (!user.is_active) {
    throw new ApiError(
      403,
      "Your account is inactive. Please contact support."
    );
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!passwordMatches) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const safeUser = {};

  for (const column of SAFE_USER_COLUMNS) {
    safeUser[column] = user[column];
  }

  const token = generateToken(user);

  return {
    user: safeUser,
    token,
  };
};

module.exports = {
  register,
  login,
};
