jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    first: jest.fn(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    returning: jest.fn(),
  };
  const db = jest.fn(() => query);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__query = query;
  return db;
});

const db = require("../src/config/database");
const propertyService = require("../src/services/property.service");

describe("property role and ownership permissions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.where.mockReturnThis();
    db.__query.insert.mockReturnThis();
    db.__query.update.mockReturnThis();
  });

  test.each(["seeker", "admin"])("rejects %s from creating a listing", async (role) => {
    await expect(propertyService.createProperty({ id: "user-1", role, verification_status: "verified" }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test.each(["unverified", "pending", "rejected"])("rejects landlord with status %s", async (verification_status) => {
    await expect(propertyService.createProperty({ id: "user-1", role: "landlord", verification_status }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test("rejects an unverified agent", async () => {
    await expect(propertyService.createProperty({ id: "agent-1", role: "agent", verification_status: "unverified" }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test("rejects management of another user's listing", async () => {
    db.__query.first.mockResolvedValue({ id: "property-1", owner_id: "owner-2" });
    await expect(propertyService.updateProperty("property-1", { id: "owner-1", role: "landlord", verification_status: "verified" }, { title: "Changed title" })).rejects.toMatchObject({ statusCode: 403 });
  });

  test("creates a draft for a verified landlord", async () => {
    const expected = { id: "property-1", owner_id: "owner-1", status: "draft" };
    db.__query.returning.mockResolvedValue([expected]);
    const result = await propertyService.createProperty({ id: "owner-1", role: "landlord", verification_status: "verified" }, { title: "A property listing" });
    expect(db).toHaveBeenCalledWith("properties");
    expect(db.__query.insert).toHaveBeenCalledWith({ title: "A property listing", owner_id: "owner-1", status: "draft" });
    expect(result).toEqual(expected);
  });
});
