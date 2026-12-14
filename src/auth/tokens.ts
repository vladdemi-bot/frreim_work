// Готовий issuer/verifier. Студент не пише JWT повторно.
import jwt from 'jsonwebtoken';
export function makeTokenHelpers(secret: string) {
    if (secret.length < 32)
        throw new Error('Run npm run setup');
    return {
        issueAccessToken: (userId: number) => jwt.sign({}, secret, { algorithm: 'HS256', subject: String(userId), issuer: 'studyflow-pr11', audience: 'studyflow-local', expiresIn: 900 }),
        verifyAccessToken: (token: string) => {
            const data = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'studyflow-pr11', audience: 'studyflow-local' });
            if (typeof data === 'string' || typeof data.sub !== 'string' || !/^\d+$/.test(data.sub))
                throw new Error('Invalid subject');
            return { id: Number(data.sub) };
        }
    };
}
