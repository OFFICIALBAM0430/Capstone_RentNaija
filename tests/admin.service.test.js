jest.mock("../src/config/database", () => {
  const db = jest.fn();
  db.transaction = jest.fn();
  db.fn = { now: jest.fn(() => "NOW") };
  return db;
});

const db = require("../src/config/database");
const adminService = require("../src/services/admin.service");

const makeTrx = ({ request = { id: "request-1", user_id: "user-1", status: "pending" } } = {}) => {
  const verificationUpdate = jest.fn().mockReturnValue({
    returning: jest.fn().mockResolvedValue([{
      id: "request-1", user_id: "user-1", status: "approved",
      admin_notes: null, reviewed_by: "admin-1", reviewed_at: "NOW",
    }]),
  });
  const userUpdate = jest.fn().mockResolvedValue(1);
  const verificationQuery = {
    where: jest.fn().mockReturnThis(),
    forUpdate: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue(request),
    update: verificationUpdate,
  };
  const userQuery = {
    where: jest.fn().mockReturnThis(),
    update: userUpdate,
  };
  const trx = jest.fn((table) => table === "verification_requests" ? verificationQuery : userQuery);
  trx.fn = { now: jest.fn(() => "NOW") };
  return { trx, verificationQuery, verificationUpdate, userQuery, userUpdate };
};

describe("administrator verification review", () => {
  beforeEach(() => jest.clearAllMocks());

  test("approves a pending request and marks the user verified", async () => {
    const mocks = makeTrx();
    db.transaction.mockImplementation((callback) => callback(mocks.trx));

    const result = await adminService.reviewVerificationRequest("request-1", "admin-1", {
      status: "approved",
    });

    expect(mocks.verificationQuery.forUpdate).toHaveBeenCalled();
    expect(mocks.verificationUpdate).toHaveBeenCalledWith(expect.objectContaining({
      status: "approved", reviewed_by: "admin-1", reviewed_at: "NOW",
    }));
    expect(mocks.userUpdate).toHaveBeenCalledWith(expect.objectContaining({
      verification_status: "verified",
    }));
    expect(result.status).toBe("approved");
  });

  test("rejects a pending request and marks the user rejected", async () => {
    const mocks = makeTrx();
    db.transaction.mockImplementation((callback) => callback(mocks.trx));

    await adminService.reviewVerificationRequest("request-1", "admin-1", {
      status: "rejected", admin_notes: "Evidence could not be verified",
    });

    expect(mocks.verificationUpdate).toHaveBeenCalledWith(expect.objectContaining({
      status: "rejected", admin_notes: "Evidence could not be verified",
    }));
    expect(mocks.userUpdate).toHaveBeenCalledWith(expect.objectContaining({
      verification_status: "rejected",
    }));
  });

  test("returns 404 when the request does not exist", async () => {
    const mocks = makeTrx({ request: undefined });
    db.transaction.mockImplementation((callback) => callback(mocks.trx));

    await expect(adminService.reviewVerificationRequest("missing", "admin-1", {
      status: "approved",
    })).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.verificationUpdate).not.toHaveBeenCalled();
  });

  test("prevents reviewing a request more than once", async () => {
    const mocks = makeTrx({ request: { id: "request-1", user_id: "user-1", status: "approved" } });
    db.transaction.mockImplementation((callback) => callback(mocks.trx));

    await expect(adminService.reviewVerificationRequest("request-1", "admin-1", {
      status: "rejected", admin_notes: "Second review",
    })).rejects.toMatchObject({ statusCode: 409 });
    expect(mocks.verificationUpdate).not.toHaveBeenCalled();
  });
});
