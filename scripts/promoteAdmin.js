require("dotenv").config();
const db = require("../src/config/database");

const run = async () => {
  const email = process.env.PROMOTE_ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error("Set PROMOTE_ADMIN_EMAIL to the existing account email before running this script.");
  }

  await db.transaction(async (trx) => {
    const user = await trx("users")
      .where({ email })
      .forUpdate()
      .first("id", "email", "role", "is_active");

    if (!user) {
      throw new Error("No account was found for that email. No changes were made.");
    }

    if (user.role === "admin") {
      console.log("This account is already an administrator. No changes were needed.");
      return;
    }

    if (!["landlord", "seeker"].includes(user.role)) {
      throw new Error(`Only landlord or seeker accounts can be promoted. Current role: ${user.role}. No changes were made.`);
    }

    if (!user.is_active) {
      throw new Error("This account is inactive. Activate and review it before promotion. No changes were made.");
    }

    await trx("users")
      .where({ id: user.id })
      .update({ role: "admin" });

    await trx("user_sessions")
      .where({ user_id: user.id })
      .whereNull("revoked_at")
      .update({ revoked_at: trx.fn.now() });

    console.log("Account successfully promoted to administrator.");
    console.log("Existing sessions were revoked. The user must log in again.");
  });
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.destroy();
  });
