/**
 * Standardized API Response helpers
 */
export const successResponse = (res, data = {}, message = null, statusCode = 200) => {
  const payload = {
    success: true,
    data
  };
  if (message) {
    payload.message = message;
  }
  return res.status(statusCode).json(payload);
};

export const errorResponse = (res, message = 'Internal Server Error', statusCode = 500, code = 'SERVER_ERROR', details = null) => {
  const payload = {
    success: false,
    error: {
      message,
      code
    }
  };
  if (details) {
    payload.error.details = details;
  }
  return res.status(statusCode).json(payload);
};

