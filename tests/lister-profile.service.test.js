jest.mock("../src/config/database", () => {
  const db = jest.fn();
  db.fn = { now: jest.fn(() => "NOW") };
  return db;
});

const db = require("../src/config/database");
const service = require("../src/services/lister-profile.service");

describe("Lister profile service role rules", () => {
  beforeEach(() => jest.clearAllMocks());

  test("blocks seeker accounts from creating lister profiles", async () => {
    await expect(service.createProfile(
      { id: "user-1", role: "seeker" },
      { lister_type: "landlord" }
    )).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test("requires landlord account type to match landlord profile type", async () => {
    db.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      first: jest.fn().mockResolvedValue(null),
    });
    await expect(service.createProfile(
      { id: "user-1", role: "landlord" },
      { lister_type: "authorised_agent" }
    )).rejects.toMatchObject({ statusCode: 422 });
  });

  test("requires agent account type to match authorised agent profile type", async () => {
    db.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      first: jest.fn().mockResolvedValue(null),
    });
    await expect(service.createProfile(
      { id: "user-1", role: "agent" },
      { lister_type: "landlord" }
    )).rejects.toMatchObject({ statusCode: 422 });
  });
});
