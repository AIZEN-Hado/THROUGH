import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const assetRoot = ".open-next/assets/_next/static";
const entries = await readdir(assetRoot, {
  recursive: true,
  withFileTypes: true,
});
const scripts = entries.filter(
  (entry) => entry.isFile() && entry.name.endsWith(".js"),
);
if (scripts.length === 0) throw new Error("No Worker browser scripts found");

const privateMaterial =
  /reviewer-only-two-checkouts|reviewer-only-support-follow-up|Alder committed authorization P-77|Billing confirms one settled|sk_(?:test|live)_[\w-]{25,}/;
for (const script of scripts) {
  const file = join(script.parentPath, script.name);
  if (privateMaterial.test(await readFile(file, "utf8"))) {
    throw new Error(`Private material in browser asset ${file}`);
  }
}
console.log(
  `Checked ${scripts.length} Worker browser scripts for private material`,
);
