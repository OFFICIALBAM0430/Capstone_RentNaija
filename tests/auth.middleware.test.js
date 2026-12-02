jest.mock("../src/config/environment", () => ({
  jwt: { secret: "test-secret-that-is-long-enough", expiresIn: "1h" },
}));

jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    first: jest.fn(),
    select: jest.fn().mockReturnThis(),
  };
  const db = jest.fn(() => query);
  db.__query = query;
  db.fn = { now: jest.fn(() => "NOW()") };
  return db;
});

const jwt = require("jsonwebtoken");
const db = require("../src/config/database");
const authenticate = require("../src/middleware/auth.middleware");

describe("authentication middleware session enforcement", () => {
  const req = { headers: {} };
  let res;
  let next;

  beforeEach(() => {
    jest.clearAllMocks();
    req.headers = {};
    res = {};
    next = jest.fn();
    db.__query.where.mockReturnThis();
    db.__query.whereNull.mockReturnThis();
    db.__query.select.mockReturnThis();
  });

  test("rejects requests without a bearer token", async () => {
    await authenticate(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      message: "Authentication required.",
    }));
  });

  test("rejects a validly signed token without a persisted active session", async () => {
    const token = jwt.sign(
      { sub: "user-1" },
      "test-secret-that-is-long-enough",
      { jwtid: "session-1", expiresIn: "1h" }
    );
    req.headers.authorization = `Bearer ${token}`;
    db.__query.first.mockResolvedValueOnce(null);

    await authenticate(req, res, next);

    expect(db).toHaveBeenCalledWith("user_sessions");
    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      message: expect.stringContaining("Session is invalid"),
    }));
  });

  test("loads the user only after confirming an active session", async () => {
    const token = jwt.sign(
      { sub: "user-1" },
      "test-secret-that-is-long-enough",
      { jwtid: "session-1", expiresIn: "1h" }
    );
    req.headers.authorization = `Bearer ${token}`;
    db.__query.first
      .mockResolvedValueOnce({ id: "session-row-1" })
      .mockResolvedValueOnce({
        id: "user-1",
        role: "seeker",
        is_active: true,
      });

    await authenticate(req, res, next);

    expect(req.user).toMatchObject({ id: "user-1", role: "seeker" });
    expect(req.auth).toEqual({ tokenId: "session-1" });
    expect(next).toHaveBeenCalledWith();
  });
});
