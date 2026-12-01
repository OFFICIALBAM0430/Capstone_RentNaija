
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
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
  const result = await authService.login(data);

  return res
    .status(200)
    .json(ApiResponse(200, "Login successful.", result));
});

module.exports = {
  register,
  login,
};
