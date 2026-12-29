// Packs the setup command into the frontend's public folder, so npx downloads it from
// Mokara's own site. Runs before the frontend starts or builds.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";
import { setupPackagePath } from "../../shared/src/agents.ts";

const cli = resolve(import.meta.dirname, "..");
const shared = resolve(cli, "../shared/src");
const { name, version, description, type, bin, engines } = JSON.parse(
  readFileSync(join(cli, "package.json"), "utf8")
);
const publicFolder = process.argv[2] ?? resolve(cli, "../frontend/public");
const target = join(publicFolder, setupPackagePath(version));
const stage = mkdtempSync(join(tmpdir(), "mokara-pack-"));

function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const done = new Set();
/** Turns one source file into JavaScript. Shared files it needs go along in dist/shared. */
function compile(source, output, sharedFolder) {
  if (done.has(output)) return;
  done.add(output);
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  const useShared = (file) => {
    compile(join(shared, `${file}.ts`), join(stage, "dist/shared", `${file}.js`), "./");
    return `from "${sharedFolder}${file}.js"`;
  };
  write(
    output,
    outputText
      .replace(/from "@mokara\/shared\/([\w-]+)"/g, (_, file) => useShared(file))
      .replace(/from "\.\/([\w-]+)\.ts"/g, (_, file) => useShared(file))
  );
}

try {
  for (const file of readdirSync(join(cli, "src")))
    compile(join(cli, "src", file), join(stage, "dist", file.replace(/\.ts$/, ".js")), "./shared/");
  write(
    join(stage, "package.json"),
    JSON.stringify({ name, version, description, type, bin, engines, files: ["dist"] }, null, 2)
  );
  // Only the current version is served.
  rmSync(dirname(target), { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  execFileSync("npm", ["pack", "--silent", "--pack-destination", dirname(target)], {
    cwd: stage,
    shell: process.platform === "win32",
  });
  readFileSync(target);
  console.log(`Packed the setup command: ${setupPackagePath(version)}`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
