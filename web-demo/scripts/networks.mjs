import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const production = process.argv.includes("--production");
for (const [site, dist] of [
  ["task-desk", "sites/task-desk/dist"],
  ["traceguard-desk", "dist/traceguard-desk"],
]) {
  const folder = production ? dist : "sites/" + site + "/public";
  const name = site.replace("-", "_");
  const manifest = folder + "/agent-manifest.json";
  if (production) {
    const origins = ["task-desk", "traceguard-desk"].map((site) => {
      const [key, configured] = readFileSync(
        "sites/" + site + "/.env.production",
        "utf8",
      )
        .trim()
        .split("=");
      return new URL(process.env[key] || configured).origin;
    });
    for (const path of [
      manifest,
      folder + "/" + name + ".hocon",
      folder + "/links.json",
    ]) {
      const original = readFileSync(path, "utf8");
      writeFileSync(
        path,
        original
          .replaceAll("http://localhost:5174", origins[0])
          .replaceAll("http://localhost:5173", origins[1]),
      );
    }
    const peer = origins[site === "task-desk" ? 0 : 1];
    writeFileSync(
      folder + "/vercel.json",
      JSON.stringify({
        framework: null,
        headers: [
          {
            source: "/(.*)",
            headers: [
              { key: "Access-Control-Allow-Origin", value: peer },
              { key: "X-Content-Type-Options", value: "nosniff" },
              {
                key: "Content-Security-Policy",
                value: "frame-ancestors " + peer,
              },
            ],
          },
        ],
      }),
    );
  }
  const args = [
    "scripts/build_network.mjs",
    folder + "/" + name + ".hocon",
    "--manifest",
    manifest,
    "--runtime",
    folder + "/runtime",
    "--out",
    folder + "/" + name + ".network.json",
  ];
  if (production) execFileSync(process.execPath, args, { stdio: "inherit" });
  execFileSync(process.execPath, [...args, "--check"], { stdio: "inherit" });
}
