import { ApiError, whenSignInEnds, withApiErrorHandling, withServiceErrorHandling } from '@/api/error-handler';
import { httpError, noAnswer, serviceErrorBody } from '../../helpers/http-errors';

describe('withApiErrorHandling', () => {
    it('passes the arguments through and returns the result', async () => {
        const fn = vi.fn().mockResolvedValue('result');

        await expect(withApiErrorHandling(fn)('a-token', 2026)).resolves.toBe('result');
        expect(fn).toHaveBeenCalledWith('a-token', 2026);
    });

    it("turns an HTTP failure into an ApiError with the service's status and body", async () => {
        const body = serviceErrorBody(400, 'name is required');
        const fn = vi.fn().mockRejectedValue(httpError(400, body));

        const failure = await withApiErrorHandling(fn)().catch(err => err);

        expect(failure).toBeInstanceOf(ApiError);
        expect(failure).toBeInstanceOf(Error);
        expect(failure.name).toBe('ApiError');
        expect(failure.message).toBe('Request failed with status code 400');
        expect(failure.status).toBe(400);
        expect(failure.data).toEqual(body);
    });

    it('keeps a body that is not JSON, such as the HTML nginx sends for a 502', async () => {
        const fn = vi.fn().mockRejectedValue(httpError(502, '<html>Bad Gateway</html>'));

        const failure = await withApiErrorHandling(fn)().catch(err => err);

        expect(failure).toMatchObject({ status: 502, data: '<html>Bad Gateway</html>' });
    });

    it('gives a null status and body when the service does not answer', async () => {
        const fn = vi.fn().mockRejectedValue(noAnswer());

        const failure = await withApiErrorHandling(fn)().catch(err => err);

        expect(failure).toBeInstanceOf(ApiError);
        expect(failure).toMatchObject({ message: 'Network Error', status: null, data: null });
    });

    it('keeps any other error as its cause, with its message, and no status or body', async () => {
        const original = new TypeError("Cannot read properties of undefined (reading 'name')");
        const fn = vi.fn().mockRejectedValue(original);

        const failure = await withApiErrorHandling(fn)().catch(err => err);

        expect(failure).toBeInstanceOf(ApiError);
        expect(failure.message).toBe("Cannot read properties of undefined (reading 'name')");
        expect(failure.cause).toBe(original);
        expect(failure.status).toBeNull();
        expect(failure.data).toBeNull();
    });
});

describe('withServiceErrorHandling', () => {
    let signInEnded;

    beforeEach(() => {
        signInEnded = vi.fn();
        whenSignInEnds(signInEnded);
    });

    afterEach(() => {
        whenSignInEnds(() => {});
    });

    it('passes the arguments through and returns the result, running no handler', async () => {
        const fn = vi.fn().mockResolvedValue('result');

        await expect(withServiceErrorHandling(fn)('a-token', 2026)).resolves.toBe('result');
        expect(fn).toHaveBeenCalledWith('a-token', 2026);
        expect(signInEnded).not.toHaveBeenCalled();
    });

    // The service checks the token itself: a 401 means it expired, or there was none to send
    it('runs the handler for an ended sign-in on a 401, and still rejects with the ApiError', async () => {
        const fn = vi.fn().mockRejectedValue(httpError(401, serviceErrorBody(401, 'Unauthorized')));

        const failure = await withServiceErrorHandling(fn)().catch(err => err);

        expect(failure).toBeInstanceOf(ApiError);
        expect(failure.status).toBe(401);
        expect(signInEnded).toHaveBeenCalledTimes(1);
    });

    // A 403 is a refusal of what was asked, not of who asked
    it.each([400, 403, 404, 500])('runs no handler on a %i', async (status) => {
        const fn = vi.fn().mockRejectedValue(httpError(status));

        await expect(withServiceErrorHandling(fn)()).rejects.toMatchObject({ status });
        expect(signInEnded).not.toHaveBeenCalled();
    });

    it('runs no handler when the service does not answer', async () => {
        const fn = vi.fn().mockRejectedValue(noAnswer());

        await expect(withServiceErrorHandling(fn)()).rejects.toMatchObject({ status: null });
        expect(signInEnded).not.toHaveBeenCalled();
    });
});

describe('withApiErrorHandling, as feral-authentication-service\'s calls use it', () => {
    afterEach(() => {
        whenSignInEnds(() => {});
    });

    // A refused single sign-on ticket answers 401, and the landing page handles it
    it('runs no handler for an ended sign-in on a 401', async () => {
        const signInEnded = vi.fn();
        whenSignInEnds(signInEnded);
        const fn = vi.fn().mockRejectedValue(httpError(401));

        await expect(withApiErrorHandling(fn)()).rejects.toMatchObject({ status: 401 });
        expect(signInEnded).not.toHaveBeenCalled();
    });
});
