export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const apiMessage = error.response?.data?.message;
  const fieldErrors = error.response?.data?.errors;
  if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
    return `${apiMessage || 'Validation failed'}: ${fieldErrors[0].message}`;
  }
  return apiMessage || error.message || fallback;
}
