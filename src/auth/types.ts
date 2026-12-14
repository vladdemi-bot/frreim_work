export interface InternalUser {
    id: number;
    name: string;
    email: string;
    passwordHash: string;
    internalNote?: string;
}
export interface LoginInput {
    email: string;
    password: string;
}
export interface UsersRepository {
    findByEmail(email: string): Promise<InternalUser | null>;
    create(input: Omit<InternalUser, 'id'>): Promise<InternalUser>;
}
export interface AuthDependencies {
    users: UsersRepository;
    dummyHash: string;
    hashPassword: (password: string) => Promise<string>;
    verifyPassword: (password: string, hash: string) => Promise<boolean>;
    issueAccessToken: (userId: number) => string;
    verifyAccessToken: (token: string) => {
        id: number;
    };
    logger: (event: 'LOGIN_OK' | 'LOGIN_DENIED' | 'SERVER_ERROR', requestId: string) => void;
}
