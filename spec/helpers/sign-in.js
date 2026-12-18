import { applicationId } from '@/utils/constants';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// A PKCE sign-in, stored as @feral-auth/pkce-client keeps one, whose
// `accessToken` is good for 15 minutes from now: the token a store sends
export function signedOnWith(accessToken) {
    localStorage.setItem(`@feral-auth/pkce-client:tokens:${applicationId}`, JSON.stringify({
        accessToken,
        refreshToken: `refresh-for-${accessToken}`,
        expiresAt: Date.now() + FIFTEEN_MINUTES,
    }));
}
