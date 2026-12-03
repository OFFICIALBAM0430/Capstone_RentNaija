jest.mock("../src/config/database", () => {
  const makeQuery = () => {
    const query = {};
    for (const method of ["where", "whereNull", "select", "orderBy", "whereIn"]) {
      query[method] = jest.fn(() => query);
    }
    query.first = jest.fn();
    return query;
  };
  const queries = {
    properties: makeQuery(),
    property_agent_authorizations: makeQuery(),
  };
  const db = jest.fn((table) => queries[table]);
  db.__queries = queries;
  return db;
});

const db = require("../src/config/database");
const authorizationService = require("../src/services/property-authorization.service");

describe("property-specific agent authorization", () => {
  const agent = { id: "agent-1", role: "agent", verification_status: "verified" };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("allows an agent to manage a property explicitly authorised by its owner", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: "landlord-1" });
    db.__queries.property_agent_authorizations.first.mockResolvedValue({ id: "authorization-1" });

    await expect(authorizationService.assertCanManageProperty("property-1", agent))
      .resolves.toMatchObject({ id: "property-1", owner_id: "landlord-1" });
    expect(db.__queries.property_agent_authorizations.where).toHaveBeenCalledWith({
      property_id: "property-1",
      landlord_id: "landlord-1",
      agent_id: "agent-1",
    });
    expect(db.__queries.property_agent_authorizations.whereNull).toHaveBeenCalledWith("revoked_at");
  });

  test("rejects an agent without an active property-specific authorization", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: "landlord-1" });
    db.__queries.property_agent_authorizations.first.mockResolvedValue(undefined);

    await expect(authorizationService.assertCanManageProperty("property-1", agent))
      .rejects.toMatchObject({ statusCode: 403 });
  });

  test("allows a verified owner to manage their own property without delegated authorization", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: "landlord-1" });

    await expect(authorizationService.assertCanManageProperty("property-1", {
      id: "landlord-1", role: "landlord", verification_status: "verified",
    })).resolves.toMatchObject({ owner_id: "landlord-1" });
    expect(db.__queries.property_agent_authorizations.first).not.toHaveBeenCalled();
  });
});
