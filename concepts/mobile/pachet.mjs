// Bundle the local HTML pages and their styles, classic scripts and images.
// Keep JavaScript at the end so scripts marked defer still see complete markup.
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {extname} from "node:path";

const root = new URL("./",import.meta.url);
const read = file => readFileSync(new URL(file,root),"utf8");
const manifest = JSON.parse(read("variants.json"));
function bundle(path) {
  const page = new URL(path,root);
  const local = file => {
    const url = new URL(file,page);
    if (!url.href.startsWith(root.href)) throw new Error("Resursă externă " + file);
    return url;
  };
  function image(file) {
    const mime = {".png":"image/png",".svg":"image/svg+xml",".webp":"image/webp"}[extname(file)];
    if (!mime) throw new Error("Format necunoscut " + file);
    return "data:" + mime + ";base64," + readFileSync(local(file)).toString("base64");
  }
  const scripts = [];
  const hashes = {script:[],style:[]};
  function embed(kind,file) {
    const source = "\n" + read(local(file)).replace(/\r\n?/g,"\n") + "\n";
    const hash = createHash("sha256").update(source).digest("base64");
    hashes[kind].push("'sha256-" + hash + "'");
    return "<"+kind+">" + source + "</"+kind+">";
  }
  return read(page)
    .replace(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*\bhref=["']([^"']+)["'][^>]*>/gi,
      (_,file) => embed("style",file))
    .replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (_,file) => {
      scripts.push(embed("script",file));
      return "";
    })
    .replace(/(<img\b[^>]*\bsrc=["'])(?!data:)([^"']+)/gi,(_,start,file) => start + image(file))
    // Where a page restricts local assets, authorize only these exact styles and scripts.
    .replace(/<meta\b[^>]*Content-Security-Policy[^>]*>/gi, meta =>
      meta.replace(/img-src 'self'(?: data:)?/g,"img-src data:")
          .replace(/(script|style)-src 'self'/g, (original,kind) =>
        hashes[kind].length ? kind+"-src "+hashes[kind].join(" ") : original))
    .replace("</body>",() => scripts.join("\n") + "\n</body>");
}

const pages = Object.fromEntries(manifest.map(({id,path})=>[id,bundle(path)]));
const json = JSON.stringify(pages).replaceAll("<","\\u003c");
const html = bundle("index.html").replace("</head>",() => '<script id="portable" type="application/json">' + json + "</script>\n</head>");
mkdirSync(new URL("build/",root),{recursive:true});
const output = new URL("build/Voost-Rescue-Mesh.html",root);
writeFileSync(output,html);
console.log(fileURLToPath(output));
