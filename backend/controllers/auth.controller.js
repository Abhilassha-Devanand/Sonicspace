import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import {
  REFRESH_COOKIE_NAME,
  acceptInvitation,
  acceptInvitationAsExistingUser,
  declineInvitation,
  disableMfa,
  enableMfa,
  getAuthenticatedUser,
  getInvitationPreview,
  getRefreshCookieOptions,
  loginUser,
  logoutAllSessions,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resetPassword,
  rotateRefreshToken,
  setupMfa,
  verifyMfaLogin,
} from '../services/auth.service.js';

function requestMeta(req) {
  return {
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  };
}

export const register = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await registerUser(req.body, requestMeta(req));

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 201,
    message: 'Account created successfully',
    data: { accessToken, user },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body, requestMeta(req));

  if (result.mfaRequired) {
    return sendResponse(res, {
      statusCode: 200,
      message: 'MFA verification required',
      data: result,
    });
  }

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Signed in successfully',
    data: { accessToken: result.accessToken, user: result.user },
  });
});

export const verifyMfa = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await verifyMfaLogin(req.body, requestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'MFA verified. Signed in.',
    data: { accessToken, user },
  });
});

export const mfaSetup = asyncHandler(async (req, res) => {
  const data = await setupMfa(req.user._id);
  return sendResponse(res, { message: 'MFA secret generated', data });
});

export const mfaEnable = asyncHandler(async (req, res) => {
  const data = await enableMfa(req.user._id, req.body.code);
  return sendResponse(res, { message: 'MFA enabled on your account', data });
});

export const mfaDisable = asyncHandler(async (req, res) => {
  const data = await disableMfa(req.user._id, req.body.code);
  return sendResponse(res, { message: 'MFA disabled', data });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const { accessToken, refreshToken, user } = await rotateRefreshToken(rawToken, requestMeta(req));

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Session refreshed',
    data: { accessToken, user },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutSession(rawToken);
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Signed out successfully',
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await logoutAllSessions(req.user._id);
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Signed out from all devices',
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await requestPasswordReset(req.body.email);
  return sendResponse(res, {
    statusCode: 200,
    message: 'If an account matches that email, password reset instructions have been prepared.',
  });
});

export const handleResetPassword = asyncHandler(async (req, res) => {
  await resetPassword(req.body);
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Password updated successfully. Please sign in again.',
  });
});

export const previewInvite = asyncHandler(async (req, res) => {
  const invitation = await getInvitationPreview(req.params.token);
  return sendResponse(res, { message: 'Invitation valid', data: { invitation } });
});

export const acceptInvite = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await acceptInvitation(req.body, requestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 201,
    message: 'Staff account activated',
    data: { accessToken, user },
  });
});

export const acceptInviteExisting = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await acceptInvitationAsExistingUser(
    req.user,
    req.body.token,
    requestMeta(req)
  );
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  return sendResponse(res, {
    statusCode: 200,
    message: 'Role invitation accepted',
    data: { accessToken, user },
  });
});

export const declineInvite = asyncHandler(async (req, res) => {
  await declineInvitation(req.user, req.params.token);
  return sendResponse(res, {
    statusCode: 200,
    message: 'Invitation declined',
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getAuthenticatedUser(req.user._id);
  return sendResponse(res, {
    statusCode: 200,
    message: 'Authenticated user retrieved',
    data: { user },
  });
});
