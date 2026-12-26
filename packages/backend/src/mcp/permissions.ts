import { MCP_SCOPES } from "@mokara/shared/agent-access";

export function validScopes(scopes: string[]) {
  return (
    scopes.length > 0 &&
    scopes.includes("mokara:read") &&
    new Set(scopes).size === scopes.length &&
    scopes.every((scope) => MCP_SCOPES.some((allowed) => allowed === scope))
  );
}
export function parseScopes(raw: string) {
  return raw.split(" ").filter(Boolean);
}
