import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@127.0.0.1:5432/trufynd',
  jwtSecret: process.env.JWT_SECRET || 'trufynd_dev_secret_change_me',
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:5173',
  isProd: process.env.NODE_ENV === 'production',
  cookieName: 'tf_session',
};
