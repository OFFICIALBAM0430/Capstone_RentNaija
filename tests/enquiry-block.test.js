jest.mock("../src/config/database", () => {
  const query = {
    join: jest.fn(),
    where: jest.fn(),
    whereNotNull: jest.fn(),
    whereNull: jest.fn(),
    select: jest.fn(),
    first: jest.fn(),
    insert: jest.fn(),
    returning: jest.fn(),
  };
  for (const method of ["join", "where", "whereNotNull", "whereNull", "select", "insert"]) {
    query[method].mockReturnValue(query);
  }
  const db = jest.fn(() => query);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__query = query;
  return db;
});

const db = require("../src/config/database");
const enquiryService = require("../src/services/enquiry.service");

describe("Enquiry blocking rules", () => {
  const seeker = { id: "11111111-1111-4111-8111-111111111111", role: "seeker", phone: "08000000000", email: "seeker@example.com" };
  const landlordId = "22222222-2222-4222-8222-222222222222";
  const propertyId = "33333333-3333-4333-8333-333333333333";
  const data = { property_id: propertyId, message: "I would like to arrange an inspection." };

  beforeEach(() => {
    jest.clearAllMocks();
    for (const method of ["join", "where", "select", "insert"]) {
      db.__query[method].mockReturnValue(db.__query);
    }
  });

  test("rejects an enquiry when the seeker has blocked the property owner", async () => {
    db.__query.first
      .mockResolvedValueOnce({ id: propertyId, owner_id: landlordId })
      .mockResolvedValueOnce({ id: "block-1" });

    await expect(enquiryService.createEnquiry(seeker, data))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db).toHaveBeenCalledWith("user_blocks");
    expect(db).not.toHaveBeenCalledWith("enquiries");
  });

  test("rejects an enquiry when the property owner has blocked the seeker", async () => {
    db.__query.first
      .mockResolvedValueOnce({ id: propertyId, owner_id: landlordId })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "block-2" });

    await expect(enquiryService.createEnquiry(seeker, data))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalledWith("enquiries");
  });

  test("creates an enquiry when neither party has blocked the other", async () => {
    const expected = { id: "enquiry-1", property_id: propertyId, seeker_id: seeker.id, lister_id: landlordId };
    db.__query.first
      .mockResolvedValueOnce({ id: propertyId, owner_id: landlordId })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    db.__query.returning.mockResolvedValueOnce([expected]);

    await expect(enquiryService.createEnquiry(seeker, data)).resolves.toEqual(expected);
    expect(db).toHaveBeenCalledWith("enquiries");
  });
});
