import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";

export function remotePeer(c: Context): string | undefined {
  return c.env?.incoming ? getConnInfo(c).remote.address : undefined;
}
