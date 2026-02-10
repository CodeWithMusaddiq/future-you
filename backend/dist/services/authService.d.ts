export declare function hashPassword(password: string): Promise<string>;
export declare function comparePassword(password: string, hash: string): Promise<boolean>;
export declare function generateToken(payload: string | object, expiresIn?: string): string;
export declare function verifyToken(token: string): any;
//# sourceMappingURL=authService.d.ts.map