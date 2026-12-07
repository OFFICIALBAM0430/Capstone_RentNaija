jest.mock("../src/config/database", () => {
  const query = {
    join: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    whereNotNull: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereILike: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    clone: jest.fn().mockReturnThis(),
    clearSelect: jest.fn().mockReturnThis(),
    clearOrder: jest.fn().mockReturnThis(),
    countDistinct: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue({ total: "1" }),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    then: (resolve, reject) => Promise.resolve([{
      id: "property-1",
      status: "available",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-03T12:00:00.000Z",
    }]).then(resolve, reject),
  };
  const db = jest.fn(() => query);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__query = query;
  return db;
});

jest.mock("../src/services/property-image.service", () => ({
  listImagesByPropertyIds: jest.fn().mockResolvedValue({ "property-1": [] }),
}));

const db = require("../src/config/database");
const propertyService = require("../src/services/property.service");

describe("public property freshness and availability", () => {
  beforeEach(() => jest.clearAllMocks());

  test("includes listing status and created/updated timestamps in browse results", async () => {
    const result = await propertyService.listProperties({ page: 1, limit: 20 });

    expect(db.__query.select).toHaveBeenCalledWith(expect.arrayContaining([
      "properties.status",
      "properties.created_at",
      "properties.updated_at",
    ]));
    expect(result.properties[0]).toMatchObject({
      status: "available",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-03T12:00:00.000Z",
    });
  });
});
