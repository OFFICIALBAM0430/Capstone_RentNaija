jest.mock("../src/config/database", () => {
  const propertiesQuery = {
    where: jest.fn(),
    first: jest.fn(),
    update: jest.fn(),
  };
  const reportsQuery = {
    where: jest.fn(),
    whereIn: jest.fn(),
    first: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    returning: jest.fn(),
  };

  propertiesQuery.where.mockReturnValue(propertiesQuery);
  reportsQuery.where.mockReturnValue(reportsQuery);
  reportsQuery.whereIn.mockReturnValue(reportsQuery);
  reportsQuery.insert.mockReturnValue(reportsQuery);
  reportsQuery.update.mockReturnValue(reportsQuery);
  reportsQuery.returning.mockResolvedValue([]);

  const db = jest.fn((table) => {
    if (table === "properties") return propertiesQuery;
    if (table === "property_reports") return reportsQuery;
    throw new Error(`Unexpected table: ${table}`);
  });
  db.fn = { now: jest.fn(() => "NOW") };
  db.__propertiesQuery = propertiesQuery;
  db.__reportsQuery = reportsQuery;
  return db;
});

const db = require("../src/config/database");
const reportService = require("../src/services/report.service");

describe("Property report creation", () => {
  const reporter = { id: "reporter-1", role: "seeker" };
  const input = {
    property_id: "property-1",
    reason: "fake_listing",
    description: "The pictures and address appear to describe different properties.",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    db.__propertiesQuery.where.mockReturnValue(db.__propertiesQuery);
    db.__reportsQuery.where.mockReturnValue(db.__reportsQuery);
    db.__reportsQuery.whereIn.mockReturnValue(db.__reportsQuery);
    db.__reportsQuery.insert.mockReturnValue(db.__reportsQuery);
    db.__reportsQuery.update.mockReturnValue(db.__reportsQuery);
    db.__reportsQuery.returning.mockResolvedValue([]);
  });

  test("rejects a listing that does not exist", async () => {
    db.__propertiesQuery.first.mockResolvedValue(null);

    await expect(reportService.createReport(reporter, input))
      .rejects.toMatchObject({ statusCode: 404 });

    expect(db).toHaveBeenCalledWith("properties");
    expect(db).not.toHaveBeenCalledWith("property_reports");
  });

  test("rejects a deactivated listing", async () => {
    db.__propertiesQuery.first.mockResolvedValue({
      id: input.property_id,
      owner_id: "owner-1",
      status: "deactivated",
    });

    await expect(reportService.createReport(reporter, input))
      .rejects.toMatchObject({ statusCode: 404 });

    expect(db).not.toHaveBeenCalledWith("property_reports");
  });

  test("prevents a user from reporting their own listing", async () => {
    db.__propertiesQuery.first.mockResolvedValue({
      id: input.property_id,
      owner_id: reporter.id,
      status: "available",
    });

    await expect(reportService.createReport(reporter, input))
      .rejects.toMatchObject({ statusCode: 422 });

    expect(db).not.toHaveBeenCalledWith("property_reports");
  });

  test("rejects a duplicate report while an earlier report is open", async () => {
    db.__propertiesQuery.first.mockResolvedValue({
      id: input.property_id,
      owner_id: "owner-1",
      status: "available",
    });
    db.__reportsQuery.first.mockResolvedValue({
      id: "existing-report",
      status: "pending",
    });

    await expect(reportService.createReport(reporter, input))
      .rejects.toMatchObject({ statusCode: 409 });

    expect(db.__reportsQuery.whereIn).toHaveBeenCalledWith("status", ["pending", "reviewing"]);
    expect(db.__reportsQuery.insert).not.toHaveBeenCalled();
  });

  test("stores a report linked to the property and authenticated reporter", async () => {
    const expected = {
      id: "report-1",
      property_id: input.property_id,
      reporter_id: reporter.id,
      reason: input.reason,
      description: input.description,
      status: "pending",
    };

    db.__propertiesQuery.first.mockResolvedValue({
      id: input.property_id,
      owner_id: "owner-1",
      status: "available",
    });
    db.__reportsQuery.first.mockResolvedValue(null);
    db.__reportsQuery.returning.mockResolvedValue([expected]);

    await expect(reportService.createReport(reporter, input)).resolves.toEqual(expected);

    expect(db.__reportsQuery.insert).toHaveBeenCalledWith({
      property_id: input.property_id,
      reporter_id: reporter.id,
      reason: input.reason,
      description: input.description,
    });
    expect(db.__reportsQuery.returning).toHaveBeenCalledWith("*");
  });

  test("does not update or deactivate the property when a report is submitted", async () => {
    db.__propertiesQuery.first.mockResolvedValue({
      id: input.property_id,
      owner_id: "owner-1",
      status: "available",
    });
    db.__reportsQuery.first.mockResolvedValue(null);
    db.__reportsQuery.returning.mockResolvedValue([{ id: "report-1" }]);

    await reportService.createReport(reporter, input);

    expect(db.__propertiesQuery.update).not.toHaveBeenCalled();
  });
});


describe("Admin report review service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.__reportsQuery.where.mockReturnValue(db.__reportsQuery);
    db.__reportsQuery.update.mockReturnValue(db.__reportsQuery);
  });

  test("returns the report reason and full linked listing for admin inspection", async () => {
    const report = { id: "report-1", property_id: "property-1", reason: "fake_listing", description: "Details do not match." };
    const property = { id: "property-1", title: "Three Bedroom Flat", status: "available", rent_amount: 2500000 };
    db.__reportsQuery.first.mockResolvedValue(report);
    db.__propertiesQuery.first.mockResolvedValue(property);

    await expect(reportService.getReportForAdmin("report-1")).resolves.toEqual({ ...report, property });
    expect(db).toHaveBeenNthCalledWith(1, "property_reports");
    expect(db).toHaveBeenNthCalledWith(2, "properties");
  });

  test("returns 404 when an admin requests a report that does not exist", async () => {
    db.__reportsQuery.first.mockResolvedValue(null);
    await expect(reportService.getReportForAdmin("missing-report"))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  test("returns 404 when the linked property no longer exists", async () => {
    db.__reportsQuery.first.mockResolvedValue({ id: "report-1", property_id: "missing-property" });
    db.__propertiesQuery.first.mockResolvedValue(null);
    await expect(reportService.getReportForAdmin("report-1"))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  test("returns 404 when an admin reviews a report that does not exist", async () => {
    db.__reportsQuery.first.mockResolvedValue(null);

    await expect(
      reportService.reviewReport("missing-report", "admin-1", {
        status: "resolved",
        admin_notes: "Reviewed.",
      })
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(db.__reportsQuery.update).not.toHaveBeenCalled();
  });

  test("records the admin decision and review metadata", async () => {
    const existing = { id: "report-1", status: "pending" };
    const reviewed = {
      id: "report-1",
      status: "resolved",
      admin_notes: "Listing details were checked.",
      reviewed_by: "admin-1",
    };
    db.__reportsQuery.first.mockResolvedValue(existing);
    db.__reportsQuery.returning.mockResolvedValue([reviewed]);

    await expect(
      reportService.reviewReport("report-1", "admin-1", {
        status: "resolved",
        admin_notes: "Listing details were checked.",
      })
    ).resolves.toEqual(reviewed);

    expect(db.__reportsQuery.update).toHaveBeenCalledWith({
      status: "resolved",
      admin_notes: "Listing details were checked.",
      reviewed_by: "admin-1",
      reviewed_at: "NOW",
      updated_at: "NOW",
    });
    expect(db.__reportsQuery.returning).toHaveBeenCalledWith("*");
  });

  test.each(["resolved", "dismissed"])(
    "prevents reopening or changing a report already marked %s",
    async (status) => {
      db.__reportsQuery.first.mockResolvedValue({ id: "report-1", status });

      await expect(
        reportService.reviewReport("report-1", "admin-1", {
          status: "reviewing",
        })
      ).rejects.toMatchObject({ statusCode: 422 });

      expect(db.__reportsQuery.update).not.toHaveBeenCalled();
    }
  );
});
