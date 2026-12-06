import dotenv from 'dotenv';
dotenv.config();

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    // Fail fast at startup rather than silently signing tokens / encrypting data
    // with a predictable fallback value.
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

export const config = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || '',
  JWT_SECRET: required('JWT_SECRET'),
  NODE_ENV: process.env.NODE_ENV || 'development'
};
