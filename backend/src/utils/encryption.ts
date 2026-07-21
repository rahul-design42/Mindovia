import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

const getEncryptionKey = () => {
    if (!process.env.ENCRYPTION_KEY) {
        console.warn('WARNING: ENCRYPTION_KEY is not defined in environment! Data will be unreadable on restart.');
        return crypto.randomBytes(32);
    }
    return Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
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
