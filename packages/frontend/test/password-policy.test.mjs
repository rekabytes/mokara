import assert from "node:assert/strict";
import { test } from "node:test";
import { newPasswordError } from "@mokara/shared/passwords";
import { normalizeError, manualError } from "../lib/errors.ts";

test("password limits count characters and bytes, so accents and emoji are measured fairly", () => {
  const samples = ["", "abcdefg", "abcdefgh", "😀".repeat(4), "  secret123  "];
  for (const character of ["a", "é", "界", "😀", "e\u0301"]) {
    for (let count = 1; count <= 75; count++) samples.push(character.repeat(count));
  }
  for (const password of samples) {
    const valid =
      Array.from(password).length >= 8 && new TextEncoder().encode(password).byteLength <= 72;
    assert.equal(newPasswordError(password) === null, valid);
  }
});

test("new-password errors use the unified inline error path without exposing the password", () => {
  for (const password of ["private", "private-long-password".repeat(10)]) {
    const message = newPasswordError(password);
    assert.ok(message);
    assert.equal(message.includes(password), false);
    const local = manualError(message);
    const server = normalizeError({ error: "invalid_input", message, status: 400 });
    assert.equal(local.action, "inline");
    assert.equal(server.action, "inline");
    assert.equal(local.message, message);
    assert.equal(server.message, message);
  }
});
