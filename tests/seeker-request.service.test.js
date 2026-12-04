jest.mock("../src/config/database", () => {
  const countQuery = {
    clearSelect: jest.fn(),
    count: jest.fn(),
    countDistinct: jest.fn(),
  };
  countQuery.clearSelect.mockReturnValue(countQuery);

  const query = {
    where: jest.fn(),
    whereILike: jest.fn(),
    join: jest.fn(),
    select: jest.fn(),
    orWhere: jest.fn(),
    whereNull: jest.fn(),
    insert: jest.fn(),
    returning: jest.fn(),
    first: jest.fn(),
    update: jest.fn(),
    orderBy: jest.fn(),
    limit: jest.fn(),
    offset: jest.fn(),
    clone: jest.fn(() => countQuery),
  };
  query.where.mockReturnValue(query);
  query.whereILike.mockReturnValue(query);
  query.join.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.orWhere.mockReturnValue(query);
  query.whereNull.mockReturnValue(query);
  query.insert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.limit.mockReturnValue(query);

  const db = jest.fn(() => query);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__query = query;
  db.__countQuery = countQuery;
  return db;
});

const db = require("../src/config/database");
const seekerRequestService = require("../src/services/seeker-request.service");

describe("Seeker request service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.where.mockReturnValue(db.__query);
    db.__query.whereILike.mockReturnValue(db.__query);
    db.__query.join.mockReturnValue(db.__query);
    db.__query.select.mockReturnValue(db.__query);
    db.__query.orWhere.mockReturnValue(db.__query);
    db.__query.whereNull.mockReturnValue(db.__query);
    db.__query.insert.mockReturnValue(db.__query);
    db.__query.update.mockReturnValue(db.__query);
    db.__query.orderBy.mockReturnValue(db.__query);
    db.__query.limit.mockReturnValue(db.__query);
    db.__query.clone.mockReturnValue(db.__countQuery);
    db.__countQuery.clearSelect.mockReturnValue(db.__countQuery);
  });

  test("creates a request and associates it with the authenticated seeker", async () => {
    const user = { id: "seeker-123", role: "seeker" };
    const requestData = {
      property_type: "Flat",
      state: "Rivers",
      lga: "Port Harcourt",
      max_budget: 1500000,
      description: "Looking for a clean two bedroom flat.",
    };
    const savedRequest = {
      id: "request-123",
      ...requestData,
      seeker_id: user.id,
      status: "open",
    };

    db.__query.returning.mockResolvedValue([savedRequest]);

    const result = await seekerRequestService.createSeekerRequest(user, requestData);

    expect(db).toHaveBeenCalledWith("seeker_requests");
    expect(db.__query.insert).toHaveBeenCalledWith({
      ...requestData,
      seeker_id: user.id,
      status: "open",
    });
    expect(result).toEqual(savedRequest);
  });

  test("prevents non-seekers from creating accommodation requests", async () => {
    const user = { id: "landlord-123", role: "landlord" };

    await expect(
      seekerRequestService.createSeekerRequest(user, { property_type: "Flat" })
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(db).not.toHaveBeenCalled();
  });

  test("rejects a partial update that makes the minimum exceed the existing maximum", async () => {
    db.__query.first.mockResolvedValue({
      id: "request-123",
      seeker_id: "seeker-123",
      status: "open",
      min_budget: "500000",
      max_budget: "1500000",
    });

    await expect(
      seekerRequestService.updateMySeekerRequest("request-123", "seeker-123", { min_budget: 2000000 })
    ).rejects.toMatchObject({
      statusCode: 422,
      message: "Minimum budget cannot exceed maximum budget.",
    });

    expect(db.__query.update).not.toHaveBeenCalled();
  });

  test("rejects a maximum-budget update below the existing minimum", async () => {
    db.__query.first.mockResolvedValue({
      id: "request-123",
      seeker_id: "seeker-123",
      status: "open",
      min_budget: "1000000",
      max_budget: "1500000",
    });

    await expect(
      seekerRequestService.updateMySeekerRequest("request-123", "seeker-123", { max_budget: 500000 })
    ).rejects.toMatchObject({ statusCode: 422 });

    expect(db.__query.update).not.toHaveBeenCalled();
  });

  test("allows a partial budget update when the effective range remains valid", async () => {
    db.__query.first.mockResolvedValue({
      id: "request-123",
      seeker_id: "seeker-123",
      status: "open",
      min_budget: "500000",
      max_budget: "1500000",
    });
    const updatedRequest = { id: "request-123", min_budget: 750000, max_budget: "1500000" };
    db.__query.returning.mockResolvedValueOnce([updatedRequest]);

    await expect(
      seekerRequestService.updateMySeekerRequest("request-123", "seeker-123", { min_budget: 750000 })
    ).resolves.toEqual(updatedRequest);

    expect(db.__query.update).toHaveBeenCalledWith({ min_budget: 750000, updated_at: "NOW" });
  });

  test("retrieves only the authenticated seeker's requests", async () => {
    const userId = "seeker-123";
    const requests = [
      { id: "request-123", seeker_id: userId, property_type: "Flat" },
    ];

    // Knex count() resolves to an array containing the aggregate row.
    db.__countQuery.count.mockResolvedValue([{ count: "1" }]);
    db.__query.offset.mockResolvedValue(requests);

    const result = await seekerRequestService.listMySeekerRequests(userId);

    expect(db).toHaveBeenCalledWith("seeker_requests");
    expect(db.__query.where).toHaveBeenCalledWith({ seeker_id: userId });
    expect(db.__countQuery.count).toHaveBeenCalledWith("* as count");
    expect(result.requests).toEqual(requests);
    expect(result.pagination).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      total_pages: 1,
    });
  });

  test("blocks unverified landlords from browsing seeker requests", async () => {
    const user = { id: "landlord-123", role: "landlord", verification_status: "pending" };
    await expect(seekerRequestService.listSeekerRequests(user)).rejects.toMatchObject({
      statusCode: 403,
      message: "Only verified landlords and authorised agents can browse seeker requests.",
    });
    expect(db).not.toHaveBeenCalled();
  });

  test("blocks verified listers whose lister profile is not approved", async () => {
    const user = { id: "agent-123", role: "agent", verification_status: "verified" };
    db.__query.first.mockResolvedValueOnce(null);
    await expect(seekerRequestService.listSeekerRequests(user)).rejects.toMatchObject({
      statusCode: 403,
      message: "Your lister profile must be approved to browse seeker requests.",
    });
    expect(db).toHaveBeenCalledWith("lister_profiles");
    expect(db.__query.where).toHaveBeenCalledWith({ user_id: user.id, approval_status: "approved" });
  });

  test("returns paginated open requests to an approved lister and applies browse filters", async () => {
    const user = { id: "landlord-123", role: "landlord", verification_status: "verified" };
    const requests = [{ id: "request-123", area: "Gwarinpa", max_budget: "1500000" }];
    db.__query.first.mockResolvedValueOnce({ user_id: user.id, approval_status: "approved" });
    db.__countQuery.countDistinct.mockResolvedValue([{ count: "1" }]);
    db.__query.offset.mockResolvedValue(requests);

    const result = await seekerRequestService.listSeekerRequests(user, {
      state: "FCT", area: "Gwarinpa", min_budget: 500000, max_budget: 1500000,
      bedrooms: 2, bathrooms: 2, page: 1, limit: 10,
    });

    expect(db).toHaveBeenNthCalledWith(1, "lister_profiles");
    expect(db).toHaveBeenNthCalledWith(2, "seeker_requests");
    expect(db.__query.join).toHaveBeenCalledWith("users", "seeker_requests.seeker_id", "users.id");
    expect(db.__query.where).toHaveBeenCalledWith("seeker_requests.status", "open");
    expect(db.__query.where).toHaveBeenCalledWith("users.is_active", true);
    expect(db.__query.whereILike).toHaveBeenCalledWith("seeker_requests.state", "FCT");
    expect(db.__query.whereILike).toHaveBeenCalledWith("seeker_requests.area", "%Gwarinpa%");
    expect(db.__countQuery.countDistinct).toHaveBeenCalledWith("seeker_requests.id as count");
    expect(result.requests).toEqual(requests);
    expect(result.pagination).toEqual({ page: 1, limit: 10, total: 1, total_pages: 1 });
  });

  test("allows admin browsing without a lister profile and returns an empty page", async () => {
    const user = { id: "admin-123", role: "admin" };
    db.__countQuery.countDistinct.mockResolvedValue([{ count: "0" }]);
    db.__query.offset.mockResolvedValue([]);

    const result = await seekerRequestService.listSeekerRequests(user);

    expect(db).toHaveBeenCalledTimes(1);
    expect(db).toHaveBeenCalledWith("seeker_requests");
    expect(result.requests).toEqual([]);
    expect(result.pagination).toMatchObject({ total: 0, total_pages: 0 });
  });


  test("hides the seeker's identifier from an approved landlord viewing an open request", async () => {
    const user = { id: "landlord-123", role: "landlord", verification_status: "verified" };
    const privateRequest = {
      id: "request-123", seeker_id: "seeker-456", status: "open",
      property_type: "Flat", state: "FCT",
    };
    db.__query.first
      .mockResolvedValueOnce({ user_id: user.id, approval_status: "approved" })
      .mockResolvedValueOnce(privateRequest);

    const result = await seekerRequestService.getSeekerRequest("request-123", user);

    expect(result).toEqual({
      id: "request-123", status: "open", property_type: "Flat", state: "FCT",
    });
    expect(result).not.toHaveProperty("seeker_id");
  });

  test("prevents a seeker from viewing another seeker's request", async () => {
    const user = { id: "seeker-123", role: "seeker" };
    db.__query.first.mockResolvedValueOnce({
      id: "request-123", seeker_id: "seeker-456", status: "open",
    });

    await expect(seekerRequestService.getSeekerRequest("request-123", user)).rejects.toMatchObject({
      statusCode: 403,
      message: "You do not have permission to view this request.",
    });
  });

  test("allows a seeker to view their own closed request", async () => {
    const user = { id: "seeker-123", role: "seeker" };
    const ownRequest = {
      id: "request-123", seeker_id: user.id, status: "closed",
    };
    db.__query.first.mockResolvedValueOnce(ownRequest);

    await expect(seekerRequestService.getSeekerRequest("request-123", user)).resolves.toEqual(ownRequest);
  });

});
