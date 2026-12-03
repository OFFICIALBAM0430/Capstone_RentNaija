jest.mock("../src/config/database", () => {
  const propertyQuery = {
    where: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    returning: jest.fn(),
  };
  const historyQuery = {
    insert: jest.fn().mockResolvedValue([{}]),
  };
  const trx = jest.fn((table) => {
    if (table === "properties") return propertyQuery;
    if (table === "property_status_history") return historyQuery;
    throw new Error(`Unexpected table: ${table}`);
  });
  trx.fn = { now: jest.fn(() => "NOW") };
  const db = jest.fn();
  db.fn = { now: jest.fn(() => "NOW") };
  db.transaction = jest.fn(async (callback) => callback(trx));
  db.__propertyQuery = propertyQuery;
  db.__historyQuery = historyQuery;
  db.__trx = trx;
  return db;
});

jest.mock("../src/services/property-authorization.service", () => ({
  assertCanManageProperty: jest.fn(),
  listAuthorizedPropertyIds: jest.fn(),
}));

const db = require("../src/config/database");
const authorizationService = require("../src/services/property-authorization.service");
const propertyService = require("../src/services/property.service");

describe("property status history (US-009)", () => {
  const landlord = {
    id: "landlord-1",
    role: "landlord",
    verification_status: "verified",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    authorizationService.assertCanManageProperty.mockResolvedValue({
      id: "property-1",
      owner_id: landlord.id,
      status: "available",
    });
    db.__propertyQuery.returning.mockResolvedValue([{
      id: "property-1",
      status: "unavailable",
    }]);
    db.__historyQuery.insert.mockResolvedValue([{}]);
  });

  test("records the previous status, new status, property and acting lister", async () => {
    const result = await propertyService.updatePropertyStatus(
      "property-1", landlord, "unavailable"
    );

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.__propertyQuery.update).toHaveBeenCalledWith({
      status: "unavailable",
      updated_at: "NOW",
    });
    expect(db.__historyQuery.insert).toHaveBeenCalledWith({
      property_id: "property-1",
      changed_by: landlord.id,
      previous_status: "available",
      new_status: "unavailable",
    });
    expect(result).toEqual({ id: "property-1", status: "unavailable" });
  });

  test("does not update or record history when the lister is unauthorised", async () => {
    authorizationService.assertCanManageProperty.mockRejectedValue({
      statusCode: 403,
      message: "Not authorised",
    });

    await expect(propertyService.updatePropertyStatus(
      "property-1", landlord, "unavailable"
    )).rejects.toMatchObject({ statusCode: 403 });

    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.__historyQuery.insert).not.toHaveBeenCalled();
  });

  test("rejects an invalid status transition without recording history", async () => {
    await expect(propertyService.updatePropertyStatus(
      "property-1", landlord, "draft"
    )).rejects.toMatchObject({ statusCode: 422 });

    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.__historyQuery.insert).not.toHaveBeenCalled();
  });
});
