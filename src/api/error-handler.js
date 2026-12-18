import axios from "axios";

export class ApiError extends Error {
    constructor(message, status, data, options) {
        super(message, options);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

// What to do when vigilant-harvest-service refuses the token, set at startup
// (main.js). Set here, not imported, so the API layer needn't import the
// store and the router, which import it
let signInEnded = () => {};

/**
 * `handler` runs when vigilant-harvest-service answers 401. It checks the
 * token itself, without asking feral, so a 401 means the token expired or
 * there was none to send: feral refused to refresh it, having ended the
 * sign-in (a sign-out elsewhere, a suspension, lost access, a password reset).
 */
export function whenSignInEnds(handler) {
    signInEnded = handler;
}

/**
 * `withApiErrorHandling`, for vigilant-harvest-service's calls: a 401 also
 * runs the handler given to `whenSignInEnds`. It still rejects, so the action
 * that made the call ends as it would.
 */
export function withServiceErrorHandling(fn) {
    const handled = withApiErrorHandling(fn);
    return async function (...args) {
        try {
            return await handled(...args);
        } catch (error) {
            if (error.status === 401) {
                signInEnded();
            }
            throw error;
        }
    };
}

export function withApiErrorHandling(fn) {
    return async function (...args) {
        try {
            return await fn(...args);
        } catch (error) {
            if (axios.isAxiosError(error)) {
                throw new ApiError(
                    error.message,
                    error.response ? error.response.status : null,
                    error.response ? error.response.data : null
                );
            } else {
                // not an HTTP failure, so there is no status or body, as with no answer
                throw new ApiError(error.message, null, null, { cause: error });
            }
        }
    };
}