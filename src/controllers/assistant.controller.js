const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const assistantService = require("../services/assistant.service");

const chat = asyncHandler(async (req, res) => {
  const result = await assistantService.chat(req.validated.body.messages);
  res.status(200).json(ApiResponse(200, "Assistant response generated successfully.", result));
});

module.exports = { chat };
