jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn(),
    first: jest.fn(),
    insert: jest.fn(),
    returning: jest.fn(),
    join: jest.fn(),
    select: jest.fn(),
    orderBy: jest.fn(),
    del: jest.fn(),
  };
  for (const method of ["where", "insert", "join", "select", "orderBy"]) {
    query[method].mockReturnValue(query);
  }
  const db = jest.fn(() => query);
  db.__query = query;
  return db;
});

const db = require("../src/config/database");
const service = require("../src/services/user-block.service");

describe("User blocking service", () => {
  const blockerId = "11111111-1111-4111-8111-111111111111";
  const blockedId = "22222222-2222-4222-8222-222222222222";

  beforeEach(() => {
    jest.clearAllMocks();
    for (const method of ["where", "insert", "join", "select", "orderBy"]) {
      db.__query[method].mockReturnValue(db.__query);
    }
  });

  test("prevents a user from blocking themselves", async () => {
    await expect(service.blockUser(blockerId, blockerId))
      .rejects.toMatchObject({ statusCode: 422 });
    expect(db).not.toHaveBeenCalled();
  });

  test("rejects a missing or inactive target account", async () => {
    db.__query.first.mockResolvedValue(null);
    await expect(service.blockUser(blockerId, blockedId))
      .rejects.toMatchObject({ statusCode: 404 });
    expect(db).toHaveBeenCalledWith("users");
    expect(db).not.toHaveBeenCalledWith("user_blocks");
  });

  test("rejects a duplicate block", async () => {
    db.__query.first
      .mockResolvedValueOnce({ id: blockedId })
      .mockResolvedValueOnce({ id: "block-1" });

    await expect(service.blockUser(blockerId, blockedId))
      .rejects.toMatchObject({ statusCode: 409 });
    expect(db.__query.insert).not.toHaveBeenCalled();
  });

  test("stores a block using the authenticated user's id", async () => {
    const expected = { id: "block-1", blocker_id: blockerId, blocked_id: blockedId };
    db.__query.first.mockResolvedValueOnce({ id: blockedId }).mockResolvedValueOnce(null);
    db.__query.returning.mockResolvedValueOnce([expected]);

    await expect(service.blockUser(blockerId, blockedId)).resolves.toEqual(expected);
    expect(db.__query.insert).toHaveBeenCalledWith({
      blocker_id: blockerId,
      blocked_id: blockedId,
    });
  });

  test("unblocks only a relationship owned by the authenticated user", async () => {
    db.__query.del.mockResolvedValueOnce(1);
    await expect(service.unblockUser(blockerId, blockedId)).resolves.toEqual({
      blocked_user_id: blockedId,
      unblocked: true,
    });
    expect(db.__query.where).toHaveBeenCalledWith({
      blocker_id: blockerId,
      blocked_id: blockedId,
    });
  });

  test("returns 404 when the block relationship does not exist", async () => {
    db.__query.del.mockResolvedValueOnce(0);
    await expect(service.unblockUser(blockerId, blockedId))
      .rejects.toMatchObject({ statusCode: 404 });
  });
});
