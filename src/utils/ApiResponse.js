
const ApiResponse = (statusCode, message, data = {}) => {
  return {
    statusCode,
    success: statusCode < 400,
    message,
    data,
  };
};

module.exports = ApiResponse;
