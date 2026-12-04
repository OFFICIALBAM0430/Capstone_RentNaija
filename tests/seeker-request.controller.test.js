jest.mock("../src/services/seeker-request.service", () => ({
  createSeekerRequest: jest.fn(),
  listMySeekerRequests: jest.fn(),
  listSeekerRequests: jest.fn(),
  getSeekerRequest: jest.fn(),
  updateMySeekerRequest: jest.fn(),
  updateMySeekerRequestStatus: jest.fn(),
}));

const service = require("../src/services/seeker-request.service");
const controller = require("../src/controllers/seeker-request.controller");

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe("Seeker request controller", () => {
  beforeEach(() => jest.clearAllMocks());

  test("publishes a request using the authenticated seeker and returns 201 confirmation", async () => {
    const user = { id: "seeker-123", role: "seeker" };
    const body = {
      property_type: "Flat",
      state: "Rivers",
      lga: "Port Harcourt",
      max_budget: 1500000,
      description: "Looking for a clean two bedroom flat.",
    };
    const savedRequest = { id: "request-123", ...body, seeker_id: user.id, status: "open" };
    service.createSeekerRequest.mockResolvedValue(savedRequest);
    const req = { user, validated: { body } };
    const res = createResponse();
    const next = jest.fn();

    controller.createSeekerRequest(req, res, next);
    await new Promise(setImmediate);

    expect(service.createSeekerRequest).toHaveBeenCalledWith(user, body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 201,
      message: "Accommodation request published successfully.",
      data: savedRequest,
    }));
    expect(next).not.toHaveBeenCalled();
  });

  test("returns the authenticated seeker's own requests", async () => {
    const user = { id: "seeker-123", role: "seeker" };
    const filters = { page: 1, limit: 20 };
    const result = { requests: [{ id: "request-123" }], pagination: { page: 1, limit: 20, total: 1, total_pages: 1 } };
    service.listMySeekerRequests.mockResolvedValue(result);
    const req = { user, validated: { query: filters } };
    const res = createResponse();
    const next = jest.fn();

    controller.listMySeekerRequests(req, res, next);
    await new Promise(setImmediate);

    expect(service.listMySeekerRequests).toHaveBeenCalledWith(user.id, filters);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 200,
      message: "Your accommodation requests retrieved successfully.",
      data: result,
    }));
    expect(next).not.toHaveBeenCalled();
  });

  test("forwards service errors to the error middleware", async () => {
    const error = new Error("Database unavailable");
    service.createSeekerRequest.mockRejectedValue(error);
    const req = { user: { id: "seeker-123", role: "seeker" }, body: {} };
    const res = createResponse();
    const next = jest.fn();

    controller.createSeekerRequest(req, res, next);
    await new Promise(setImmediate);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
