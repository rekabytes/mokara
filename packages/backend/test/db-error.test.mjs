import assert from "node:assert/strict";
import { test } from "node:test";
import { isMalformedId } from "../src/lib/db-error.ts";

test("only a badly formed id counts as one, not other database failures", () => {
  const says = (message) => isMalformedId(new Error(message));
  assert.equal(says('Invalid input value: invalid input syntax for type uuid: "123"'), true);
  assert.equal(says("Can't reach database server"), false);
  assert.equal(says('invalid input syntax for type integer: "x"'), false);
});
