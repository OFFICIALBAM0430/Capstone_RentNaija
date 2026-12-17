const { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } = require("../src/validators/auth.validator");

describe("applicant registration validation", () => {
  const valid = { first_name: "Moses", last_name: "Balogun", email: "moses@example.com", phone: "08012345678", password: "SecurePass123" };

  test("defaults an omitted role to seeker", () => {
    const { error, value } = registerSchema.validate(valid);
    expect(error).toBeUndefined();
    expect(value.role).toBe("seeker");
  });

  test.each(["seeker", "landlord", "agent"])("accepts public role %s", (role) => {
    expect(registerSchema.validate({ ...valid, role }).error).toBeUndefined();
  });

  test("rejects public administrator registration", () => {
    expect(registerSchema.validate({ ...valid, role: "admin" }).error).toBeDefined();
  });

  test("rejects malformed email and phone", () => {
    expect(registerSchema.validate({ ...valid, email: "not-an-email" }).error).toBeDefined();
    expect(registerSchema.validate({ ...valid, phone: "1" }).error).toBeDefined();
  });

  test.each(["short1", "lettersOnly", "12345678"])("rejects weak password %s", (password) => {
    expect(registerSchema.validate({ ...valid, password }).error).toBeDefined();
  });

  test("login requires a valid email and password", () => {
    expect(loginSchema.validate({ email: "bad", password: "x" }).error).toBeDefined();
    expect(loginSchema.validate({ email: valid.email, password: "x" }).error).toBeUndefined();
  });
});

describe("password reset validation", () => {
  test("requires a valid email for forgot-password", () => {
    expect(forgotPasswordSchema.validate({ email: "person@example.com" }).error).toBeUndefined();
    expect(forgotPasswordSchema.validate({ email: "not-an-email" }).error).toBeDefined();
  });

  test("requires a 64-character hex token and a strong new password", () => {
    const valid = { token: "a".repeat(64), new_password: "NewSecure123" };
    expect(resetPasswordSchema.validate(valid).error).toBeUndefined();
    expect(resetPasswordSchema.validate({ ...valid, token: "short" }).error).toBeDefined();
    expect(resetPasswordSchema.validate({ ...valid, new_password: "weakpass" }).error).toBeDefined();
  });
});
