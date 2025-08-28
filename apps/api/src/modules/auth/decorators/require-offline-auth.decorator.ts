import { SetMetadata } from '@nestjs/common';

export const REQUIRE_OFFLINE_AUTH_KEY = 'requireOfflineAuth';
export const RequireOfflineAuth = () => SetMetadata(REQUIRE_OFFLINE_AUTH_KEY, true);