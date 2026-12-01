#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
function copyReleaseSources({manifestPath,outputDir,repoRoot}){
  const mf=path.resolve(manifestPath),root=path.resolve(repoRoot||path.resolve(path.dirname(mf),"../..")),m=JSON.parse(fs.readFileSync(mf,"utf8"));
  if(m.format!=="dots-inventory-release/v1"||!Array.isArray(m.files)||!m.files.length)throw new Error("Некорректный release-manifest.json.");
  const out=path.resolve(outputDir),seen=new Set();fs.mkdirSync(out,{recursive:true});
  for(const f of m.files){
    const name=String(f.name||""),p=String(f.source_path||"").replace(/\\/g,"/");
    if(!/^[A-Za-z0-9_.-]+\.gs$/.test(name)||path.posix.basename(p)!==name||p.startsWith("/")||p.split("/").some(x=>!x||x==="."||x===".."))throw new Error("Недопустимая запись source file в release manifest: "+name);
    if(seen.has(name.toLowerCase()))throw new Error("Дублирующееся имя файла после flatten: "+name);seen.add(name.toLowerCase());
    const abs=path.resolve(root,p);if(!abs.startsWith(root+path.sep)||!fs.existsSync(abs)||!fs.lstatSync(abs).isFile())throw new Error("Исходник релиза не найден или путь недопустим: "+p);
    const bytes=fs.readFileSync(abs);if(bytes.length!==Number(f.size_bytes))throw new Error("Размер исходника не совпадает с release manifest: "+name);
    if(crypto.createHash("sha256").update(bytes).digest("hex")!==String(f.sha256||"").toLowerCase())throw new Error("SHA-256 исходника не совпадает с release manifest: "+name);
    fs.writeFileSync(path.join(out,name),bytes);
  }return {file_count:seen.size,output_dir:out};
}
if(require.main===module){try{const r=copyReleaseSources({manifestPath:process.argv[2]||"dist/release-metadata/release-manifest.json",outputDir:process.argv[3]||"dist/DotsInventory_release/Apps_Script",repoRoot:process.argv[4]||process.cwd()});process.stdout.write("Copied and verified "+r.file_count+" Apps Script files to "+r.output_dir+"\n");}catch(e){process.stderr.write((e&&e.stack)||String(e));process.stderr.write("\n");process.exitCode=1;}}
module.exports={copyReleaseSources};
