import { randomBytes } from "node:crypto";

/** URL-safe random id, e.g. "p_Xk3v9QmT0aB2". */
export const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString("base64url")}`;
