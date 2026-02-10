import jwt, { SignOptions, Secret } from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { loadConfig } from "../config/env";

const config = loadConfig();
const JWT_SECRET: Secret = (config.JWT_SECRET as Secret) || "dev-secret";

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: string | object, expiresIn = "7d"): string {
  const options: SignOptions = { expiresIn: (expiresIn as unknown) as any };
  return jwt.sign(payload as any, JWT_SECRET, options);
}

export function verifyToken(token: string): any {
  try {
    return jwt.verify(token, JWT_SECRET as Secret);
  } catch (err) {
    return null;
  }
}
