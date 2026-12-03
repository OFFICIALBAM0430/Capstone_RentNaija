jest.mock("../src/config/database", () => {
  const makeQuery = () => {
    const query = {};
    for (const method of ["where", "whereNull", "select", "insert", "onConflict", "merge"]) {
      query[method] = jest.fn(() => query);
    }
    query.first = jest.fn();
    query.returning = jest.fn();
    query.update = jest.fn();
    return query;
  };
  const queries = {
    properties: makeQuery(),
    users: makeQuery(),
    lister_profiles: makeQuery(),
    property_agent_authorizations: makeQuery(),
  };
  const db = jest.fn((table) => queries[table]);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__queries = queries;
  return db;
});

const db = require("../src/config/database");
const authorizationService = require("../src/services/property-authorization.service");

describe("landlord-managed agent authorization lifecycle", () => {
  const landlord = { id: "landlord-1", role: "landlord", verification_status: "verified" };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("allows a verified landlord to authorize an active, verified agent with an approved profile", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: landlord.id });
    db.__queries.users.first.mockResolvedValue({
      id: "agent-1", role: "agent", verification_status: "verified", is_active: true,
    });
    db.__queries.lister_profiles.first.mockResolvedValue({ id: "profile-1" });
    const authorization = { id: "authorization-1", property_id: "property-1", agent_id: "agent-1" };
    db.__queries.property_agent_authorizations.returning.mockResolvedValue([authorization]);

    await expect(authorizationService.authorizeAgent("property-1", landlord, "agent-1"))
      .resolves.toEqual(authorization);

    expect(db.__queries.property_agent_authorizations.insert).toHaveBeenCalledWith({
      property_id: "property-1", landlord_id: landlord.id, agent_id: "agent-1", revoked_at: null,
    });
    expect(db.__queries.property_agent_authorizations.onConflict).toHaveBeenCalledWith([
      "property_id", "agent_id",
    ]);
    expect(db.__queries.property_agent_authorizations.merge).toHaveBeenCalledWith({
      landlord_id: landlord.id, revoked_at: null, updated_at: "NOW",
    });
  });

  test("rejects authorization when the requesting landlord does not own the property", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: "someone-else" });

    await expect(authorizationService.authorizeAgent("property-1", landlord, "agent-1"))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db.__queries.users.first).not.toHaveBeenCalled();
  });

  test("rejects an agent without an approved authorised-agent profile", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: landlord.id });
    db.__queries.users.first.mockResolvedValue({
      id: "agent-1", role: "agent", verification_status: "verified", is_active: true,
    });
    db.__queries.lister_profiles.first.mockResolvedValue(undefined);

    await expect(authorizationService.authorizeAgent("property-1", landlord, "agent-1"))
      .rejects.toMatchObject({ statusCode: 422 });
    expect(db.__queries.property_agent_authorizations.insert).not.toHaveBeenCalled();
  });

  test("revokes an active authorization for a property owned by the landlord", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: landlord.id });
    db.__queries.property_agent_authorizations.update.mockResolvedValue(1);

    await expect(authorizationService.revokeAgent("property-1", landlord, "agent-1"))
      .resolves.toEqual({ property_id: "property-1", agent_id: "agent-1", revoked: true });

    expect(db.__queries.property_agent_authorizations.whereNull).toHaveBeenCalledWith("revoked_at");
    expect(db.__queries.property_agent_authorizations.update).toHaveBeenCalledWith({
      revoked_at: "NOW", updated_at: "NOW",
    });
  });

  test("rejects revocation by a landlord who does not own the property", async () => {
    db.__queries.properties.first.mockResolvedValue({ id: "property-1", owner_id: "someone-else" });

    await expect(authorizationService.revokeAgent("property-1", landlord, "agent-1"))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db.__queries.property_agent_authorizations.update).not.toHaveBeenCalled();
  });
});
