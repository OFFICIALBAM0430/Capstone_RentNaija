jest.mock("../src/config/database", () => {
  const makeQuery = () => {
    const query = {};
    for (const method of ["where", "whereNull", "select", "orderBy", "whereIn"]) {
      query[method] = jest.fn(() => query);
    }
    query.first = jest.fn();
    query.update = jest.fn(() => query);
    query.returning = jest.fn();
    return query;
  };
  const queries = {
    properties: makeQuery(),
    property_agent_authorizations: makeQuery(),
    lister_profiles: makeQuery(),
    property_status_history: { insert: jest.fn().mockResolvedValue([{}]) },
  };
  const db = jest.fn((table) => queries[table]);
  db.fn = { now: jest.fn(() => "NOW") };
  const trx = jest.fn((table) => queries[table]);
  trx.fn = db.fn;
  db.transaction = jest.fn(async (callback) => callback(trx));
  db.__queries = queries;
  return db;
});

const db = require("../src/config/database");
const propertyService = require("../src/services/property.service");

describe("authorised agent listing management permissions", () => {
  const agent = { id: "agent-1", role: "agent", verification_status: "verified" };

  beforeEach(() => jest.clearAllMocks());

  test("allows an authorised agent to update a listing status", async () => {
    db.__queries.properties.first.mockResolvedValue({
      id: "property-1", owner_id: "landlord-1", status: "draft",
    });
    db.__queries.property_agent_authorizations.first.mockResolvedValue({ id: "authorization-1" });
    db.__queries.properties.returning.mockResolvedValue([{
      id: "property-1", status: "unavailable",
    }]);

    await expect(propertyService.updatePropertyStatus("property-1", agent, "unavailable"))
      .resolves.toEqual({ id: "property-1", status: "unavailable" });

    expect(db.__queries.properties.update).toHaveBeenCalledWith({
      status: "unavailable", updated_at: "NOW",
    });
  });

  test("allows an authorised agent to deactivate a listing", async () => {
    db.__queries.properties.first.mockResolvedValue({
      id: "property-1", owner_id: "landlord-1", status: "available",
    });
    db.__queries.property_agent_authorizations.first.mockResolvedValue({ id: "authorization-1" });

    await expect(propertyService.deleteProperty("property-1", agent)).resolves.toBeUndefined();

    expect(db.__queries.properties.update).toHaveBeenCalledWith({
      status: "deactivated", updated_at: "NOW",
    });
  });

  test("blocks an agent from changing status after authorization is revoked", async () => {
    db.__queries.properties.first.mockResolvedValue({
      id: "property-1", owner_id: "landlord-1", status: "draft",
    });
    db.__queries.property_agent_authorizations.first.mockResolvedValue(undefined);

    await expect(propertyService.updatePropertyStatus("property-1", agent, "unavailable"))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db.__queries.properties.update).not.toHaveBeenCalled();
  });
});
