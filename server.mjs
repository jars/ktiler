import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import {
  applyThemeOverride,
  parseDevCliArgs,
  resolveThemeOverride,
  resolveThemeYearOverride,
  previewFiles as siteFiles,
} from "./site-files.mjs";

const usage = "Usage: bun run dev [--theme <name|none>] [--year <YYYY>]";
let theme = null;
let year = null;
try {
  const parsed = parseDevCliArgs(process.argv.slice(2), { usage });
  if (parsed.help) {
    console.log(usage);
    process.exit(0);
  }
  theme = parsed.theme ?? resolveThemeOverride(process.env.KTILER_THEME || null);
  year = parsed.year ?? resolveThemeYearOverride(process.env.KTILER_THEME_YEAR || null);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 5173);

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const directory = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const resolved = siteFiles.has(pathname) ? pathname : `${directory}index.html`;
  const file = siteFiles.get(resolved);
  if (!file || !["GET", "HEAD"].includes(request.method)) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  try {
    let body = file.render
      ? file.render()
      : await readFile(new URL(file.source, import.meta.url));
    if ((theme || year) && resolved.endsWith(".html")) {
      body = applyThemeOverride(resolved, Buffer.isBuffer(body) ? body.toString("utf8") : body, theme, year);
    }
    response.writeHead(200, {
      "Content-Type": file.mime,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    if (error.code === "ENOENT" && file.source?.startsWith("dist/")) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Build the installer and downloads for local preview with npm run build:kwin.");
      return;
    }
    response.writeHead(500);
    response.end("Could not read file");
  }
});
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
const overrideSummary = [
  theme ? `theme override: ${theme}` : null,
  year ? `year: ${year}` : null,
].filter(Boolean).join(", ");
server.listen(port, host, () => console.log(`ktiler website: http://${host}:${server.address().port}${overrideSummary ? ` (${overrideSummary})` : ""}`));
