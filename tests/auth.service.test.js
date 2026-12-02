jest.mock("../src/config/environment", () => ({
  jwt: { secret: "test-secret-that-is-long-enough", expiresIn: "1h" },
}));

jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    first: jest.fn(),
    insert: jest.fn().mockReturnThis(),
    returning: jest.fn(),
    update: jest.fn(),
  };
  const db = jest.fn(() => query);
  db.__query = query;
  db.fn = { now: jest.fn(() => "NOW()") };
  db.transaction = jest.fn(async (callback) => callback(db));
  return db;
});

jest.mock("bcrypt", () => ({
  hash: jest.fn().mockResolvedValue("hashed-password"),
  compare: jest.fn(),
}));

const db = require("../src/config/database");
const bcrypt = require("bcrypt");
const authService = require("../src/services/auth.service");

describe("authentication service registration and login", () => {
  const applicant = {
    first_name: " Moses ",
    last_name: " Balogun ",
    email: " MOSES@EXAMPLE.COM ",
    phone: " 08012345678 ",
    password: "SecurePass123",
    role: "landlord",
  };
  const safeUser = {
    id: "user-1",
    first_name: "Moses",
    last_name: "Balogun",
    email: "moses@example.com",
    phone: "08012345678",
    role: "landlord",
    verification_status: "unverified",
    is_active: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.where.mockReturnThis();
    db.__query.whereNull.mockReturnThis();
    db.__query.insert.mockReturnThis();
    db.__query.first.mockResolvedValue(null);
    db.__query.returning.mockResolvedValue([safeUser]);
    db.__query.update.mockResolvedValue(1);
    db.transaction.mockImplementation(async (callback) => callback(db));
  });

  test("normalises fields, hashes password, creates a session, and returns safe user data", async () => {
    const result = await authService.register(applicant);

    expect(db).toHaveBeenCalledWith("users");
    expect(db.__query.where).toHaveBeenCalledWith({ email: "moses@example.com" });
    expect(bcrypt.hash).toHaveBeenCalledWith("SecurePass123", 12);
    expect(db.__query.insert).toHaveBeenCalledWith(expect.objectContaining({
      first_name: "Moses",
      last_name: "Balogun",
      email: "moses@example.com",
      phone: "08012345678",
      password_hash: "hashed-password",
      role: "landlord",
      verification_status: "unverified",
      is_active: true,
    }));
    expect(db).toHaveBeenCalledWith("user_sessions");
    expect(db.__query.insert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: safeUser.id,
      token_id: expect.any(String),
      expires_at: expect.any(Date),
    }));
    expect(result.user).toEqual(safeUser);
    expect(result.user).not.toHaveProperty("password_hash");
    expect(result.token).toEqual(expect.any(String));
  });

  test("rejects a duplicate email before hashing or inserting", async () => {
    db.__query.first.mockResolvedValue({ id: "existing-user" });

    await expect(authService.register(applicant)).rejects.toMatchObject({ statusCode: 409 });
    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("rejects administrator self-registration at the service layer", async () => {
    await expect(authService.register({ ...applicant, role: "admin" })).rejects.toMatchObject({ statusCode: 400 });
    expect(db).not.toHaveBeenCalled();
  });

  test("maps a concurrent unique-email database conflict to 409", async () => {
    db.__query.returning.mockRejectedValue({ code: "23505" });

    await expect(authService.register(applicant)).rejects.toMatchObject({ statusCode: 409 });
  });

  test("login creates a persisted session and returns safe user data", async () => {
    db.__query.first.mockResolvedValue({ ...safeUser, password_hash: "stored-hash" });
    bcrypt.compare.mockResolvedValue(true);

    const result = await authService.login({ email: " MOSES@EXAMPLE.COM ", password: "SecurePass123" });

    expect(bcrypt.compare).toHaveBeenCalledWith("SecurePass123", "stored-hash");
    expect(result.user).toEqual(safeUser);
    expect(result.user).not.toHaveProperty("password_hash");
    expect(result.token).toEqual(expect.any(String));
    expect(db.__query.insert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: safeUser.id,
      token_id: expect.any(String),
      expires_at: expect.any(Date),
    }));
  });

  test("uses the same unauthenticated error for unknown emails and wrong passwords", async () => {
    db.__query.first.mockResolvedValue(null);
    await expect(authService.login({ email: applicant.email, password: "wrong" }))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password." });

    db.__query.first.mockResolvedValue({ ...safeUser, password_hash: "stored-hash" });
    bcrypt.compare.mockResolvedValue(false);
    await expect(authService.login({ email: applicant.email, password: "wrong" }))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password." });
  });

  test("returns the same generic login error for inactive accounts", async () => {
    db.__query.first.mockResolvedValue({ ...safeUser, is_active: false, password_hash: "stored-hash" });
    bcrypt.compare.mockResolvedValue(true);

    await expect(authService.login({ email: applicant.email, password: "SecurePass123" }))
      .rejects.toMatchObject({ statusCode: 401, message: "Invalid email or password." });
    expect(db.transaction).not.toHaveBeenCalled();
  });

  test("revokes the current session during logout", async () => {
    await authService.logout({ userId: safeUser.id, tokenId: "token-123" });

    expect(db).toHaveBeenCalledWith("user_sessions");
    expect(db.__query.where).toHaveBeenCalledWith({ user_id: safeUser.id, token_id: "token-123" });
    expect(db.__query.whereNull).toHaveBeenCalledWith("revoked_at");
    expect(db.__query.update).toHaveBeenCalledWith({ revoked_at: "NOW()" });
  });
});
