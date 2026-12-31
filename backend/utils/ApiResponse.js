/**
 * Standardized API response envelope across all /api/v1 endpoints.
 */
export function sendResponse(res, { statusCode = 200, message = 'OK', data = null, meta = undefined } = {}) {
  const payload = {
    success: statusCode >= 200 && statusCode < 300,
    message,
    data,
  };

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}
