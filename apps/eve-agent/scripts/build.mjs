import { execSync } from "node:child_process";

const major = Number(process.versions.node.split(".")[0]);
if (major < 24) {
  console.log(`eve build skipped: needs Node 24 or newer, running ${process.versions.node}`);
} else {
  execSync("eve build", { stdio: "inherit" });
}
