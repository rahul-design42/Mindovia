import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

// A random fallback key generated once per process, NOT per call — generating a
// fresh random key on every call (as this previously did) means encrypt() and a
// later decrypt() never use the same key, so every message becomes permanently
// undecryptable (GCM auth-tag verification throws) whenever ENCRYPTION_KEY is unset.
let fallbackKey: Buffer | null = null;

const getEncryptionKey = (): Buffer => {
    if (!process.env.ENCRYPTION_KEY) {
        if (!fallbackKey) {
            console.warn('WARNING: ENCRYPTION_KEY is not defined in environment! Using an ephemeral key — messages will be unreadable after a restart.');
            fallbackKey = crypto.randomBytes(32);
        }
        return fallbackKey;
    }
    const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
    if (key.length !== 32) {
        throw new Error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes) for AES-256-GCM.');
    }
    return key;
};

export interface EncryptedData {
    encryptedMessage: string;
    iv: string;
    authTag: string;
}

export const encryptText = (text: string): EncryptedData => {
    const iv = crypto.randomBytes(12); // 96-bit IV is standard for GCM
    const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    
    return {
        encryptedMessage: encrypted,
        iv: iv.toString('hex'),
        authTag: authTag
    };
};

export const decryptText = (encryptedData: EncryptedData): string => {
    const decipher = crypto.createDecipheriv(
        ALGORITHM, 
        getEncryptionKey(), 
        Buffer.from(encryptedData.iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encryptedMessage, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
};
