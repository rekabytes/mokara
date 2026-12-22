import { z } from "zod";
import {
  createSubtaskSchema,
  orderSubtasksSchema,
  updateSubtaskSchema,
} from "../lib/validation.ts";
import { uuid, type McpPrincipal } from "./access.ts";
import { McpFailure } from "./errors.ts";
import { domainJson } from "./internal-api.ts";
import { mutation, requireTarget } from "./operations.ts";

// One flat object, because some MCP clients reject a union at the schema root.
// Each action's own fields are checked in `stepEdit`.
export const editStepsSchema = z
  .object({
    action: z.enum(["add", "update", "reorder"]),
    task_id: uuid.optional(),
    step_id: uuid.optional(),
    title: createSubtaskSchema.shape.title.optional(),
    done: z.boolean().optional(),
    step_ids: orderSubtasksSchema.shape.ids.optional(),
  })
  .strict();

const stepEdit = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("add"),
    task_id: uuid,
    title: createSubtaskSchema.shape.title,
  }),
  z
    .strictObject({
      action: z.literal("update"),
      step_id: uuid,
      task_id: uuid.optional(),
      ...updateSubtaskSchema.shape,
    })
    .refine((edit) => edit.title !== undefined || edit.done !== undefined, {
      message: "title or done is required",
    }),
  z.strictObject({
    action: z.literal("reorder"),
    task_id: uuid,
    step_ids: orderSubtasksSchema.shape.ids,
  }),
]);

export async function editSteps(
  principal: McpPrincipal,
  input: z.output<typeof editStepsSchema> & { workspace_id: string; request_id: string }
) {
  const { workspace_id, request_id, ...fields } = input;
  const parsed = stepEdit.safeParse(fields);
  if (!parsed.success)
    throw new McpFailure(
      "invalid_input",
      `Invalid fields for action=${input.action}: ${parsed.error.issues
        .map((issue) => [issue.path.join("."), issue.message].filter(Boolean).join(" "))
        .join("; ")}`,
      400
    );
  const edit = parsed.data;
  const base = { workspace_id, request_id };
  // Ledger names and payloads match the former add_step, update_step and
  // reorder_steps tools, so a retry of an older request still replays.
  if (edit.action === "update") {
    const data = { title: edit.title, done: edit.done };
    const ledger = { ...base, item_id: edit.step_id, data };
    return mutation(principal, "update_step", "mokara:write", ledger, async () => {
      await requireTarget(principal, workspace_id, "subtask", edit.step_id);
      return domainJson(principal, `/subtasks/${edit.step_id}`, "PATCH", data);
    });
  }
  const add = edit.action === "add";
  const data = add ? { title: edit.title } : { ids: edit.step_ids };
  const ledger = { ...base, task_id: edit.task_id, data };
  return mutation(
    principal,
    add ? "add_step" : "reorder_steps",
    "mokara:write",
    ledger,
    async () => {
      await requireTarget(principal, workspace_id, "task", edit.task_id);
      return add
        ? domainJson(principal, `/tasks/${edit.task_id}/subtasks`, "POST", data)
        : domainJson(principal, `/tasks/${edit.task_id}/subtasks/order`, "PUT", data);
    }
  );
}
