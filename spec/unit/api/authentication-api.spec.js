import axios from 'axios';
import authenticationApi from '@/api/authentication-api';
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
});
