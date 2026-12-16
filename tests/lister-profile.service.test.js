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

  test("preserves approval when only the WhatsApp phone changes", async () => {
    const approvedProfile = {
      id: "profile-1",
      user_id: "user-1",
      lister_type: "landlord",
      approval_status: "approved",
      reviewed_by: "admin-1",
      review_notes: "Reviewed",
      reviewed_at: "2026-12-01T10:00:00.000Z",
    };
    const whatsappPhone = "+2348098765432";
    const updatedProfile = {
      ...approvedProfile,
      whatsapp_phone: whatsappPhone,
      updated_at: "NOW",
    };
    const query = {
      where: jest.fn().mockReturnThis(),
      first: jest.fn().mockResolvedValue(approvedProfile),
      update: jest.fn().mockReturnThis(),
      returning: jest.fn().mockResolvedValue([updatedProfile]),
    };
    db.mockReturnValue(query);

    const result = await service.updateProfile(
      { id: "user-1", role: "landlord" },
      { whatsapp_phone: whatsappPhone }
    );

    expect(query.update).toHaveBeenCalledWith({
      whatsapp_phone: whatsappPhone,
      updated_at: "NOW",
    });
    expect(result.approval_status).toBe("approved");
    expect(result.reviewed_by).toBe("admin-1");
  });

  test("requires re-approval when another profile field changes too", async () => {
    const approvedProfile = {
      id: "profile-1",
      user_id: "user-1",
      lister_type: "landlord",
      approval_status: "approved",
      reviewed_by: "admin-1",
      review_notes: "Reviewed",
      reviewed_at: "2026-12-01T10:00:00.000Z",
    };
    const changes = {
      whatsapp_phone: "+2348098765432",
      display_name: "Updated Properties",
    };
    const updatedProfile = {
      ...approvedProfile,
      ...changes,
      approval_status: "pending",
      reviewed_by: null,
      review_notes: null,
      reviewed_at: null,
      updated_at: "NOW",
    };
    const query = {
      where: jest.fn().mockReturnThis(),
      first: jest.fn().mockResolvedValue(approvedProfile),
      update: jest.fn().mockReturnThis(),
      returning: jest.fn().mockResolvedValue([updatedProfile]),
    };
    db.mockReturnValue(query);

    const result = await service.updateProfile(
      { id: "user-1", role: "landlord" },
      changes
    );

    expect(query.update).toHaveBeenCalledWith({
      ...changes,
      approval_status: "pending",
      reviewed_by: null,
      review_notes: null,
      reviewed_at: null,
      updated_at: "NOW",
    });
    expect(result.approval_status).toBe("pending");
  });
});