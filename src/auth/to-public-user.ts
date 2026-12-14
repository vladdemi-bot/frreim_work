import type { InternalUser } from './types';
export function toPublicUser(user: InternalUser) {
    return { id: user.id, name: user.name, email: user.email };
}
