import axios from 'axios';
import authenticationApi from '@/api/authentication-api';
import { ApiError } from '@/api/error-handler';
import { httpError, noAnswer } from '../../helpers/http-errors';

vi.mock('axios', async importOriginal =>
    (await import('../../helpers/axios-mock')).axiosWithMockedRequests(importOriginal));

// The VITE_AUTH_SERVICE_V0_BASE_URL set in vitest.config.js
const authServiceUrl = 'https://api.test/feral-authentication-service/v0';

describe('authenticationApi', () => {
    let log;

    beforeEach(() => {
        log = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    describe('exchangeCode', () => {
        it('redeems the code with the verifier, as a form, for this application and its redirect URI', async () => {
            axios.post.mockResolvedValue({ data: { access_token: 'actor-token', token_type: 'Bearer' } });

            const token = await authenticationApi.exchangeCode('a-code', 'a-verifier');

            const [url, body] = axios.post.mock.calls[0];
            expect(url).toBe(`${authServiceUrl}/token`);
            // URLSearchParams, which axios sends form-encoded
            expect(body).toBeInstanceOf(URLSearchParams);
            expect(Object.fromEntries(body)).toEqual({
                grant_type: 'authorization_code',
                code: 'a-code',
                code_verifier: 'a-verifier',
                client_id: 'test-application-id',
                redirect_uri: 'https://vh.test/apps/vigilant-harvest/callback',
            });
            expect(token).toBe('actor-token');
        });

        it('rejects with an ApiError when the code is refused', async () => {
            axios.post.mockRejectedValue(httpError(400));

            const failure = await authenticationApi.exchangeCode('a-code', 'a-verifier').catch(err => err);

            expect(failure).toBeInstanceOf(ApiError);
            expect(failure.status).toBe(400);
        });
    });

    describe('verifySsoToken', () => {
        it('exchanges the SSO token for an actor token, for this application', async () => {
            axios.post.mockResolvedValue({ data: { token: 'actor-token' } });

            const token = await authenticationApi.verifySsoToken('sso-token');

            expect(axios.post).toHaveBeenCalledWith(`${authServiceUrl}/tokens/sso/execute`, {
                applicationId: 'test-application-id',
                ssoToken: 'sso-token',
            });
            expect(token).toBe('actor-token');
        });

        it('logs and rejects with an ApiError when the exchange fails', async () => {
            axios.post.mockRejectedValue(httpError(401));

            const failure = await authenticationApi.verifySsoToken('sso-token').catch(err => err);

            expect(failure).toBeInstanceOf(ApiError);
            expect(failure.status).toBe(401);
            expect(log).toHaveBeenCalledWith('token is invalid');
        });
    });

    describe('verifyActorToken', () => {
        it('is true when the service accepts the token', async () => {
            axios.post.mockResolvedValue({ data: {} });

            await expect(authenticationApi.verifyActorToken('actor-token')).resolves.toBe(true);
            expect(axios.post).toHaveBeenCalledWith(`${authServiceUrl}/tokens/verify`, {}, {
                headers: { 'x-feral-auth-token': 'actor-token' },
            });
        });

        it.each([
            ['rejects the token', httpError(401)],
            ['fails', httpError(500)],
            ['does not answer', noAnswer()],
        ])('is false, and logs, when the service %s', async (_, error) => {
            axios.post.mockRejectedValue(error);

            await expect(authenticationApi.verifyActorToken('actor-token')).resolves.toBe(false);
            expect(log).toHaveBeenCalledWith('token is invalid');
        });
    });

    describe('logout', () => {
        it("ends the token's session on the service", async () => {
            axios.post.mockResolvedValue({ status: 204, data: '' });

            await authenticationApi.logout('actor-token');

            expect(axios.post).toHaveBeenCalledWith(`${authServiceUrl}/logout`, {}, {
                headers: { 'x-feral-auth-token': 'actor-token' },
            });
        });

        it('rejects with an ApiError, keeping the status, when the service refuses', async () => {
            axios.post.mockRejectedValue(httpError(401));

            const failure = await authenticationApi.logout('actor-token').catch(err => err);

            expect(failure).toBeInstanceOf(ApiError);
            expect(failure.status).toBe(401);
        });
    });
});
