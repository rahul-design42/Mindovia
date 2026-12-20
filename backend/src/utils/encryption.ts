import crypto from 'crypto';
import { config } from '../config/env';

const ALGORITHM = 'aes-256-gcm';
// Checked when the server starts (config/env.ts): there is no other key to fall back on.
const key = Buffer.from(config.ENCRYPTION_KEY, 'hex');

export interface EncryptedData {
    encryptedMessage: string;
    iv: string;
    authTag: string;
}

export const encryptText = (text: string): EncryptedData => {
    const iv = crypto.randomBytes(12); // 96-bit IV is standard for GCM
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = cipher.update(text, 'utf8', 'hex') + cipher.final('hex');
    return { encryptedMessage: encrypted, iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex') };
};

export const decryptText = (data: EncryptedData): string => {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(data.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(data.authTag, 'hex'));
    return decipher.update(data.encryptedMessage, 'hex', 'utf8') + decipher.final('utf8');
};
