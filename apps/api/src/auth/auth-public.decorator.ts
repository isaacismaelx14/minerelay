import { SetMetadata } from '@nestjs/common';

export const AUTH_PUBLIC_KEY = 'authPublic';
export const AuthPublic = () => SetMetadata(AUTH_PUBLIC_KEY, true);
