const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const ApiError = require("../utils/ApiError");
const authService = require("../services/auth.service");

const register = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  const result = await authService.register(data);

  return res
    .status(201)
    .json(ApiResponse(201, "Account registered successfully.", result));
});

const login = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;

  if (
    !data ||
    typeof data !== "object" ||
    typeof data.email !== "string" ||
    typeof data.password !== "string"
  ) {
    throw new ApiError(422, "Email and password are required.");
  }

  const result = await authService.login(data);

  return res
    .status(200)
    .json(ApiResponse(200, "Login successful.", result));
});

const forgotPassword = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  await authService.requestPasswordReset(data);

  return res.status(200).json(ApiResponse(
    200,
    "If an account exists for that email, a password reset link has been sent.",
    {}
  ));
});

const resetPassword = asyncHandler(async (req, res) => {
  const data = req.validated?.body || req.body;
  await authService.resetPassword(data);

  return res.status(200).json(ApiResponse(200, "Password reset successful. Please log in again.", {}));
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout({
    userId: req.user.id,
    tokenId: req.auth.tokenId,
  });

  return res
    .status(200)
    .json(ApiResponse(200, "Logout successful.", {}));
});

module.exports = {
  register,
  login,
  logout,
  forgotPassword,
  resetPassword,
};
