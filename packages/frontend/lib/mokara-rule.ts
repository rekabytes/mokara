/** The rule Mokara setup adds to an agent's global rules file, shown for people
 * who add it by hand. Must match DEFAULT_RULE in packages/cli/src/rules.ts. */
export const MOKARA_DEFAULT_RULE =
  "When I ask about tasks, projects, KPIs or planned work, use Mokara unless I name another tool. " +
  "Don't create or change anything in Mokara unless I ask. Asking you to work on a task covers " +
  "moving it to In progress when you start and to Done when it's finished.";
