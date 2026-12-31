import { configs } from "../configs";

export function list(verbose: boolean) {
  const platforms = { darwin: "macOS", linux: "Linux", win32: "Windows" };
  for (const category of ["essential", "optional", "legacy"]) {
    console.log(category);
    for (const [name, config] of Object.entries(configs)) {
      if (config.category !== category) continue;
      const label = config.platform ? ` (${platforms[config.platform]} only)` : "";
      console.log(`  ${name}${label}`);
      if (verbose) {
        for (const source of config.sources) console.log(`    ${source}`);
      }
    }
    console.log();
  }
}
