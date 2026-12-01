require("dotenv").config();
const bcrypt = require("bcrypt");
const db = require("../src/config/database");

const run = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const firstName = process.env.ADMIN_FIRST_NAME || "RentNaija";
  const lastName = process.env.ADMIN_LAST_NAME || "Administrator";
  const phone = process.env.ADMIN_PHONE;

  if (!email || !password || !phone) {
    throw new Error("Set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_PHONE in your local environment before running this script.");
  }
  if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("ADMIN_PASSWORD must be 8-128 characters and contain at least one letter and one number.");
  }

  const existing = await db("users").where({ email }).first();
  if (existing) {
    if (existing.role !== "admin") throw new Error("That email already belongs to a non-admin account. No changes were made.");
    console.log("Administrator account already exists.");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await db("users").insert({
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    password_hash: passwordHash,
    role: "admin",
    verification_status: "verified",
    is_active: true,
  });
  console.log("Administrator account created. Remove ADMIN_PASSWORD from the environment after use.");
};

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(async () => {
  await db.destroy();
});
