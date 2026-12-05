const { createReportSchema, reportListSchema, reviewReportSchema } = require("../src/validators/report.validator");

describe("Property report validators", () => {
  test("accepts supported suspicious-listing report reasons", () => {
    const result = createReportSchema.validate({
      property_id: "b2c8b39e-1d9b-4b73-8a9e-cc6d5f8d5a11",
      reason: "fake_listing",
      description: "The pictures and address appear to describe different properties.",
    });
    expect(result.error).toBeUndefined();
  });
  test("rejects unsupported report reasons", () => {
    expect(createReportSchema.validate({
      property_id: "b2c8b39e-1d9b-4b73-8a9e-cc6d5f8d5a11",
      reason: "spam",
      description: "This listing appears suspicious to me.",
    }).error).toBeTruthy();
  });
  test("validates admin review status", () => {
    expect(reviewReportSchema.validate({ status: "resolved", admin_notes: "Listing checked." }).error).toBeUndefined();
    expect(reviewReportSchema.validate({ status: "pending" }).error).toBeTruthy();
  });
  test("rejects HTML and script markup in admin notes", () => {
    expect(reviewReportSchema.validate({
      status: "resolved",
      admin_notes: "<script>alert(1)</script>",
    }).error).toBeTruthy();
    expect(reviewReportSchema.validate({
      status: "resolved",
      admin_notes: "<b>Reviewed</b>",
    }).error).toBeTruthy();
  });
  test("accepts ordinary plain-text admin notes", () => {
    expect(reviewReportSchema.validate({
      status: "resolved",
      admin_notes: "Reviewed the listing and confirmed the details.",
    }).error).toBeUndefined();
  });
  test("supports report queue filters", () => {
    expect(reportListSchema.validate({ status: "reviewing", page: 1, limit: 10 }).error).toBeUndefined();
  });
});
