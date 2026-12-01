jest.mock("../src/utils/ApiError", () => class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
});

const authorizeRoles = require("../src/middleware/role.middleware");

describe("role-based authorization middleware", () => {
  const run = (user, roles) => {
    const req = { user };
    const next = jest.fn();
    authorizeRoles(...roles)(req, {}, next);
    return next;
  };

  test("returns 401 when no authenticated user is attached", () => {
    expect(run(undefined, ["admin"])).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  test.each(["seeker", "landlord", "agent"])("allows %s on a route explicitly granted that role", (role) => {
    expect(run({ id: "u1", role }, [role])).toHaveBeenCalledWith();
  });

  test.each([
    ["seeker", "admin"],
    ["landlord", "admin"],
    ["agent", "admin"],
    ["admin", "landlord"],
  ])("rejects %s from a %s-only route", (actualRole, allowedRole) => {
    expect(run({ id: "u1", role: actualRole }, [allowedRole])).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});
