import {
    Body, CanActivate, Controller, ExecutionContext, HttpCode, HttpException,
    Inject, Injectable, Module, Post, UnauthorizedException,
} from '@nestjs/common';
import { config } from '../config';
import { ApiError } from './api-error';
import { authenticate } from './authenticate';
import { makeDemoDependencies } from './dependencies';
import { parseLoginInput } from './parse-login';
import { toPublicUser } from './to-public-user';
import type { AuthDependencies } from './types';

const AUTH_DEPENDENCIES = Symbol('AUTH_DEPENDENCIES');

@Controller('auth')
class AuthController {
    constructor(@Inject(AUTH_DEPENDENCIES) private readonly deps: AuthDependencies) {}

    @Post('login')
    @HttpCode(200)
    async login(@Body() body: unknown) {
        try {
            const user = await authenticate(parseLoginInput(body), this.deps);
            return {
                accessToken: this.deps.issueAccessToken(user.id),
                tokenType: 'Bearer',
                expiresIn: 900,
                user: toPublicUser(user),
            };
        } catch (error) {
            if (error instanceof ApiError) {
                throw new HttpException({ code: error.code }, error.status);
            }
            throw error;
        }
    }
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
    constructor(@Inject(AUTH_DEPENDENCIES) private readonly deps: AuthDependencies) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<{ headers: { authorization?: string } }>();
        const match = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '');
        if (match) {
            try {
                this.deps.verifyAccessToken(match[1]);
                return true;
            } catch {
                throw new UnauthorizedException({ code: 'INVALID_ACCESS_TOKEN' });
            }
        }
        throw new UnauthorizedException({ code: 'INVALID_ACCESS_TOKEN' });
    }
}

@Module({
    controllers: [AuthController],
    providers: [
        { provide: AUTH_DEPENDENCIES, useFactory: () => makeDemoDependencies(config.JWT_SECRET) },
        AccessTokenGuard,
    ],
    exports: [AccessTokenGuard, AUTH_DEPENDENCIES],
})
export class AuthModule {}
