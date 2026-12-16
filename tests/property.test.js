jest.mock("../src/config/database", () => {
  const query = {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    join: jest.fn().mockReturnThis(),
    whereNotNull: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    del: jest.fn().mockResolvedValue(0),
    orderBy: jest.fn(),
    first: jest.fn(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    returning: jest.fn(),
  };
  const db = jest.fn(() => query);
  db.fn = { now: jest.fn(() => "NOW") };
  db.__query = query;
  return db;
});

const db = require("../src/config/database");
const propertyService = require("../src/services/property.service");

describe("property role and ownership permissions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.__query.first.mockReset();
    db.__query.returning.mockReset();
    db.__query.where.mockReturnThis();
    db.__query.whereIn.mockReturnThis();
    db.__query.del.mockResolvedValue(0);
    db.__query.orderBy.mockReset();
    db.__query.insert.mockReturnThis();
    db.__query.update.mockReturnThis();
  });

  test.each(["seeker", "admin"])("rejects %s from creating a listing", async (role) => {
    await expect(propertyService.createProperty({ id: "user-1", role, verification_status: "verified" }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test.each(["unverified", "pending", "rejected"])("rejects landlord with status %s", async (verification_status) => {
    await expect(propertyService.createProperty({ id: "user-1", role: "landlord", verification_status }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test("rejects an unverified agent", async () => {
    await expect(propertyService.createProperty({ id: "agent-1", role: "agent", verification_status: "unverified" }, { title: "A property listing" })).rejects.toMatchObject({ statusCode: 403 });
    expect(db).not.toHaveBeenCalled();
  });

  test("rejects management of another user's listing", async () => {
    db.__query.first.mockResolvedValue({ id: "property-1", owner_id: "owner-2" });
    await expect(propertyService.updateProperty("property-1", { id: "owner-1", role: "landlord", verification_status: "verified" }, { title: "Changed title" })).rejects.toMatchObject({ statusCode: 403 });
  });

  test("returns only the authenticated lister's own listings, including drafts", async () => {
    const expected = [{ id: "property-1", owner_id: "owner-1", status: "draft", images: [] }];
    db.__query.orderBy.mockResolvedValue(expected);

    const result = await propertyService.listMyProperties("owner-1");

    expect(db).toHaveBeenCalledWith("properties");
    expect(db.__query.where).toHaveBeenCalledWith({ owner_id: "owner-1" });
    expect(db.__query.orderBy).toHaveBeenCalledWith("created_at", "desc");
    expect(result).toEqual(expected);
  });

  test("creates a draft and persists rent and known or unknown fee disclosures", async () => {
    const expected = { id: "property-1", owner_id: "owner-1", status: "draft" };
    db.__query.returning.mockResolvedValue([expected]);
    const input = {
      title: "A property listing",
      rent_amount: 2500000,
      rent_period: "yearly",
      amenities: ["Water supply", "Parking"],
      extra_fees: [
        { name: "Agency fee", amount: 250000 },
        { name: "Caution fee" },
      ],
    };
    const result = await propertyService.createProperty(
      { id: "owner-1", role: "landlord", verification_status: "verified" },
      input
    );

    expect(db).toHaveBeenCalledWith("properties");
    expect(db.__query.insert).toHaveBeenCalledWith({
      title: "A property listing",
      rent_amount: 2500000,
      rent_period: "yearly",
      amenities: JSON.stringify(["Water supply", "Parking"]),
      extra_fees: JSON.stringify([
        { name: "Agency fee", applicability: "applicable", amount_type: "fixed", amount: 250000, amount_confirmed: false, description: null },
        { name: "Caution fee", applicability: "unknown", amount_type: "fixed", amount: null, amount_confirmed: false, description: null },
      ]),
      owner_id: "owner-1",
      status: "draft",
    });
    expect(result).toEqual(expected);
  });

  test("allows an explicitly authorised agent to edit a property listing", async () => {
    const existing = { id: "property-1", owner_id: "owner-1" };
    const authorization = { id: "authorization-1" };
    const updated = { id: "property-1", title: "Updated by authorised agent" };
    db.__query.first
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(authorization);
    db.__query.returning.mockResolvedValue([updated]);

    const result = await propertyService.updateProperty(
      "property-1",
      { id: "agent-1", role: "agent", verification_status: "verified" },
      { title: "Updated by authorised agent" }
    );

    expect(db.__query.update).toHaveBeenCalledWith({
      title: "Updated by authorised agent",
      updated_at: "NOW",
    });
    expect(result).toEqual(updated);
  });

  test("updates rent and fee disclosures while preserving unknown fee amounts", async () => {
    const owner = { id: "property-1", owner_id: "owner-1" };
    const updated = {
      id: "property-1",
      rent_amount: 3000000,
      rent_period: "yearly",
      extra_fees: [{ name: "Service charge" }],
    };
    db.__query.first.mockResolvedValue(owner);
    db.__query.returning.mockResolvedValue([updated]);

    const result = await propertyService.updateProperty(
      "property-1",
      { id: "owner-1", role: "landlord", verification_status: "verified" },
      {
        rent_amount: 3000000,
        rent_period: "yearly",
        extra_fees: [{ name: "Service charge" }],
      }
    );

    expect(db.__query.update).toHaveBeenCalledWith({
      rent_amount: 3000000,
      rent_period: "yearly",
      extra_fees: JSON.stringify([{ name: "Service charge", applicability: "unknown", amount_type: "fixed", amount: null, amount_confirmed: false, description: null }]),
      updated_at: "NOW",
    });
    expect(result).toEqual(updated);
  });

  test("returns the WhatsApp number separately from the contact phone", async () => {
    const propertyContact = {
      owner_id: "owner-1",
      display_name: "Test Lister",
      contact_phone: "08012345678",
      whatsapp_phone: "+2348098765432",
      contact_email: "lister@example.com",
    };

    db.__query.first
      .mockResolvedValueOnce(propertyContact)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    const result = await propertyService.getPropertyContact(
      "property-1",
      { id: "seeker-1", role: "seeker" }
    );

    expect(result).toEqual({
      advertiser_name: "Test Lister",
      phone: "08012345678",
      whatsapp_phone: "+2348098765432",
      email: "lister@example.com",
    });
    expect(db.__query.select).toHaveBeenCalledWith(
      "properties.owner_id",
      "lister_profiles.display_name",
      "lister_profiles.contact_phone",
      "lister_profiles.whatsapp_phone",
      "lister_profiles.contact_email"
    );
  });
});
