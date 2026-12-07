const Joi = require("joi");
const {
  duplicatePhotoFlagListSchema,
  reviewDuplicatePhotoFlagSchema,
} = require("../src/validators/duplicate-photo-review.validator");

describe("duplicate photo review validators (US-020)", () => {
  test("accepts supported queue filters and applies pagination defaults", () => {
    const { error, value } = duplicatePhotoFlagListSchema.validate({
      detection_status: "completed",
      review_status: "pending",
    });
    expect(error).toBeUndefined();
    expect(value.page).toBe(1);
    expect(value.limit).toBe(20);
  });

  test("rejects unsupported detection and review statuses", () => {
    expect(duplicatePhotoFlagListSchema.validate({ detection_status: "fraud" }).error).toBeDefined();
    expect(duplicatePhotoFlagListSchema.validate({ review_status: "approved" }).error).toBeDefined();
  });

  test("requires an explicit human review decision", () => {
    expect(reviewDuplicatePhotoFlagSchema.validate({}).error).toBeDefined();
    expect(reviewDuplicatePhotoFlagSchema.validate({ review_status: "confirmed_duplicate" }).error).toBeUndefined();
    expect(reviewDuplicatePhotoFlagSchema.validate({ review_status: "not_duplicate" }).error).toBeUndefined();
    expect(reviewDuplicatePhotoFlagSchema.validate({ review_status: "action_taken" }).error).toBeUndefined();
  });

  test("rejects HTML in administrator notes", () => {
    const { error } = reviewDuplicatePhotoFlagSchema.validate({
      review_status: "confirmed_duplicate",
      admin_notes: "<script>alert(1)</script>",
    });
    expect(error).toBeDefined();
  });

  test("rejects automatic fraud or publication decisions as review statuses", () => {
    expect(reviewDuplicatePhotoFlagSchema.validate({ review_status: "fraud" }).error).toBeDefined();
    expect(reviewDuplicatePhotoFlagSchema.validate({ review_status: "reject_listing" }).error).toBeDefined();
  });
});
