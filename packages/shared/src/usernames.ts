import { TEXT } from "./limits.ts";

const RULE = new RegExp(`^[a-z0-9_]{${TEXT.usernameMin},${TEXT.username}}$`);
export const isUsername = (value: string): boolean => RULE.test(value);
export const USERNAME_RULE = `${TEXT.usernameMin} to ${TEXT.username} lowercase letters, numbers or underscores`;
