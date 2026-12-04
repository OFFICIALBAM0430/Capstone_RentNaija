jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    returning: jest.fn(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn(),
    clone: jest.fn(),
  };

  const countQuery = {
    clearSelect: jest.fn().mockReturnThis(),
    count: jest.fn(),
  };

  query.clone.mockReturnValue(countQuery);

  const db = jest.fn(() => query);
  db.__query = query;
  db.__countQuery = countQuery;

  return db;
});

const db = require("../src/config/database");
const seekerRequestService = require("../src/services/seeker-request.service");

describe("Seeker request service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.where.mockReturnThis();
    db.__query.insert.mockReturnThis();
    db.__query.orderBy.mockReturnThis();
    db.__query.limit.mockReturnThis();
    db.__query.clone.mockReturnValue(db.__countQuery);
    db.__countQuery.clearSelect.mockReturnThis();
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

  test("retrieves only the authenticated seeker's requests", async () => {
    const userId = "seeker-123";
    const requests = [
      { id: "request-123", seeker_id: userId, property_type: "Flat" },
    ];

    db.__countQuery.count.mockResolvedValue([{ count: "1" }]);
    db.__query.offset.mockResolvedValue(requests);

    const result = await seekerRequestService.listMySeekerRequests(userId);

    expect(db).toHaveBeenCalledWith("seeker_requests");
    expect(db.__query.where).toHaveBeenCalledWith({ seeker_id: userId });
    expect(result.requests).toEqual(requests);
    expect(result.pagination).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      total_pages: 1,
    });
  });
});
