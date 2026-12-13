// Turn the production build into a portable file with a hash-pinned script.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const read = (p) => readFileSync("dist/" + p, "utf8");
let page = read("index.html");
const script = page.match(/<script [^>]*src="\.\/([^"]+)"[^>]*><\/script>/);
const style = page.match(/<link [^>]*href="\.\/([^"]+\.css)"[^>]*>/);
const js = read(script[1]);
if (/<\/script/i.test(js)) throw Error("Unexpected script terminator");
const hash = createHash("sha256").update(js).digest("base64");
const css = read(style[1]).replace(
  /url\(\.\/([^)]+\.woff2)\)/g,
  (_, file) =>
    "url(data:font/woff2;base64," +
    readFileSync("dist/assets/" + file).toString("base64") +
    ")",
);
page = page
  .replace(
    "script-src &#39;self&#39;",
    "script-src &#39;sha256-" + hash + "&#39;",
  )
  .replace("font-src &#39;self&#39;", "font-src data:")
  .replace(style[0], () => "<style>" + css + "</style>")
  .replace(script[0], () => '<script type="module">' + js + "</script>");
writeFileSync("dist/TallyPulse.html", page);
