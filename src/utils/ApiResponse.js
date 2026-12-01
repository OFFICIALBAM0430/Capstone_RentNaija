const ApiResponse = (statusCode, message, data = {}) => {
  return {
    statusCode,
    success: statusCode < 400 || true,
    message,
    data,
  };
};

module.exports = ApiResponse;
