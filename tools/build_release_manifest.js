#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const FORMAT="dots-inventory-release/v1",MIN_UPDATER="0.3.0";
const DEFAULT_SOURCE_MANIFEST=path.resolve(__dirname,"build/source-manifest.json");
const sha256=data=>crypto.createHash("sha256").update(data).digest("hex");
function match(source,regex,label){const found=source.match(regex);if(!found)throw new Error("Не удалось определить "+label+" из исходников.");return found[1];}
function safeRepositoryPath(value,sourceRoot){
  const p=String(value||"").replace(/\\/g,"/");
  if(!p||p.startsWith("/")||p.split("/").some(x=>!x||x==="."||x===".."))throw new Error("Недопустимый путь production-модуля в source manifest: "+value);
  if(!p.startsWith(sourceRoot+"/")||!p.endsWith(".gs"))throw new Error("Production-модуль должен быть .gs внутри sourceRoot: "+value);
  return p;
}
function walkGsFiles(dir,root,out=[]){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const abs=path.join(dir,e.name),rel=path.posix.join(root,e.name);
    if(e.isSymbolicLink())throw new Error("Symlink запрещён внутри Apps Script source tree: "+rel);
    if(e.isDirectory())walkGsFiles(abs,rel,out);else if(e.isFile()&&e.name.endsWith(".gs"))out.push(rel);
  }return out.sort();
}
function loadSourceManifest(sourceManifestPath){
  const manifestPath=path.resolve(sourceManifestPath||DEFAULT_SOURCE_MANIFEST);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
  if(manifest.format!=="dots-inventory-apps-script-source-manifest/v1")throw new Error("Неподдерживаемый формат source manifest.");
  if(!Array.isArray(manifest.modules)||!manifest.modules.length)throw new Error("source manifest должен содержать непустой modules[].");
  const repoRoot=path.resolve(path.dirname(manifestPath),"../..");
  const sourceRoot=String(manifest.sourceRoot||"").replace(/\\/g,"/").replace(/^\/+|\/+$/g,"");
  if(!sourceRoot||sourceRoot.split("/").some(x=>x==="."||x===".."))throw new Error("Некорректный sourceRoot в source manifest.");
  const sourceDirectory=path.resolve(repoRoot,sourceRoot),paths=new Set(),names=new Set();
  const modules=manifest.modules.map(item=>{
    const p=safeRepositoryPath(item&&item.path,sourceRoot),absolute=path.resolve(repoRoot,p),name=path.posix.basename(p);
    if(!absolute.startsWith(sourceDirectory+path.sep))throw new Error("Путь модуля выходит за sourceRoot: "+p);
    if(paths.has(p))throw new Error("Повторный путь в source manifest: "+p);
    if(names.has(name.toLowerCase()))throw new Error("Имена Apps Script файлов после flatten не должны совпадать: "+name);
    if(item.role!=="application")throw new Error("В release modules допускается только role=application: "+p);
    if(!fs.existsSync(absolute)||!fs.lstatSync(absolute).isFile())throw new Error("Production-модуль из source manifest не найден: "+p);
    paths.add(p);names.add(name.toLowerCase());return {name,source_path:p,absolute_path:absolute};
  });
  const expected=Number(manifest.expectedModuleCount);
  if(!Number.isSafeInteger(expected)||expected!==modules.length)throw new Error("expectedModuleCount не совпадает с modules.length: ожидалось "+expected+", найдено "+modules.length+".");
  const exclusions=manifest.exclusions||{};
  const excluded=new Set((exclusions.runtimeProbeFiles||[]).map(p=>String(p).replace(/\\/g,"/")));
  let testFilePattern=null;
  if(exclusions.testFilePattern!==undefined&&exclusions.testFilePattern!==null&&String(exclusions.testFilePattern)!==""){
    try{testFilePattern=new RegExp(String(exclusions.testFilePattern));}
    catch(error){throw new Error("Некорректный exclusions.testFilePattern в source manifest: "+String(error&&error.message||error));}
  }
  const actual=walkGsFiles(sourceDirectory,sourceRoot).filter(p=>
    !excluded.has(p)&&!(testFilePattern&&testFilePattern.test(path.posix.basename(p)))
  ),declared=new Set(modules.map(m=>m.source_path));
  const missing=modules.map(m=>m.source_path).filter(p=>!actual.includes(p)),undeclared=actual.filter(p=>!declared.has(p));
  if(missing.length||undeclared.length)throw new Error(["source manifest не соответствует фактическому Apps Script source tree.",missing.length?"Отсутствуют: "+missing.join(", "):"",undeclared.length?"Не включены в manifest: "+undeclared.join(", "):""].filter(Boolean).join(" "));
  const bootstrap=Array.isArray(manifest.bootstrapModules)?manifest.bootstrapModules:[];
  const bootstrapSeen=new Set();
  bootstrap.forEach(v=>{const p=safeRepositoryPath(v,sourceRoot);if(!paths.has(p))throw new Error("bootstrapModules содержит файл вне modules[]: "+p);if(bootstrapSeen.has(p))throw new Error("Повторный файл в bootstrapModules: "+p);bootstrapSeen.add(p);});
  return {manifest,manifest_path:manifestPath,repo_root:repoRoot,source_root:sourceRoot,source_directory:sourceDirectory,modules};
}
function listAppsScriptFiles(sourceDir,sourceManifestPath){const x=loadSourceManifest(sourceManifestPath);if(sourceDir&&path.resolve(sourceDir)!==x.source_directory)throw new Error("sourceDir не совпадает с sourceRoot из source manifest.");return x.modules;}
function buildManifest({repository,commit,tag,sourceDir,sourceManifestPath,channel,sourceBranch}){
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository||""))throw new Error("GITHUB_REPOSITORY должен иметь формат owner/repository.");
  if(!/^[0-9a-f]{40}$/i.test(commit||""))throw new Error("GITHUB_SHA должен содержать полный 40-символьный commit SHA.");
  const version=String(tag||"").match(/^dots-inventory-v(\d+\.\d+\.\d+(?:-preview\.\d+)?)$/);
  if(!version)throw new Error("Тег релиза должен иметь формат dots-inventory-vMAJOR.MINOR.PATCH или dots-inventory-vMAJOR.MINOR.PATCH-preview.N.");
  const inferred=/-preview\.\d+$/.test(tag)?"preview":"stable",releaseChannel=String(channel||inferred).toLowerCase();
  if(releaseChannel!==inferred)throw new Error("Канал релиза не соответствует суффиксу Git-тега.");
  const branch=String(sourceBranch||"").trim();
  if(releaseChannel==="preview"&&!/^(feature|release|hotfix)\/[A-Za-z0-9._/-]+$/.test(branch))throw new Error("Для Preview требуется исходная ветка feature/*, release/* или hotfix/*.");
  if(releaseChannel==="stable"&&branch&&branch!=="main")throw new Error("Stable-релиз должен собираться из main.");
  const loaded=loadSourceManifest(sourceManifestPath);
  if(sourceDir&&path.resolve(sourceDir)!==loaded.source_directory)throw new Error("SOURCE_DIR не совпадает с sourceRoot из source manifest.");
  const config=fs.readFileSync(path.join(loaded.source_directory,"00_DI3_AppConfig.gs"),"utf8");
  const schema=fs.readFileSync(path.join(loaded.source_directory,"33_DI3_SchemaVersioning.gs"),"utf8");
  const timeZone=match(config,/TIME_ZONE\s*:\s*"([^"]+)"/,"DI3_APP_CONFIG.TIME_ZONE");
  try{new Intl.DateTimeFormat("en-US",{timeZone}).format(new Date());}catch(e){throw new Error("DI3_APP_CONFIG.TIME_ZONE должен быть корректным идентификатором IANA: "+timeZone);}
  const schemaVersion=Number(match(schema,/var\s+DI3_SCHEMA_VERSION\s*=\s*(\d+)\s*;/,"DI3_SCHEMA_VERSION"));
  if(!Number.isSafeInteger(schemaVersion)||schemaVersion<1)throw new Error("DI3_SCHEMA_VERSION должен быть положительным целым числом.");
  const files=loaded.modules.map(m=>{
    const bytes=fs.readFileSync(m.absolute_path);if(bytes.includes(0))throw new Error("NUL byte обнаружен в "+m.source_path);
    const encoded=m.source_path.split("/").map(encodeURIComponent).join("/");
    return {name:m.name,type:"SERVER_JS",source_path:m.source_path,raw_url:"https://raw.githubusercontent.com/"+repository+"/"+commit.toLowerCase()+"/"+encoded,size_bytes:bytes.length,sha256:sha256(bytes)};
  });
  return {format:FORMAT,product:"Dots Inventory",release_version:version[1],git_tag:tag,release_channel:releaseChannel,source_branch:branch||"main",git_commit:commit.toLowerCase(),target_schema_version:schemaVersion,application_time_zone:timeZone,minimum_updater_version:MIN_UPDATER,manifest_policy:"PRESERVE_TARGET_PROJECT_MANIFEST",source_policy:"PINNED_COMMIT_RAW_FILES",source_manifest:"tools/build/source-manifest.json",files};
}
function writeReleaseArtifacts(options){
  const manifest=buildManifest(options);fs.mkdirSync(options.outputDir,{recursive:true});
  const bytes=Buffer.from(JSON.stringify(manifest,null,2)+"\n","utf8");
  fs.writeFileSync(path.join(options.outputDir,"release-manifest.json"),bytes);
  fs.writeFileSync(path.join(options.outputDir,"release-manifest.sha256"),sha256(bytes)+"  release-manifest.json\n");
  fs.writeFileSync(path.join(options.outputDir,"SHA256SUMS.txt"),manifest.files.map(f=>f.sha256+"  Apps_Script/"+f.name).join("\n")+"\n");return manifest;
}
if(require.main===module){
  try{const sourceManifestPath=path.resolve(process.env.SOURCE_MANIFEST||DEFAULT_SOURCE_MANIFEST),loaded=loadSourceManifest(sourceManifestPath);
    const manifest=writeReleaseArtifacts({repository:process.env.GITHUB_REPOSITORY,commit:process.env.GITHUB_SHA,tag:process.env.GITHUB_REF_NAME,channel:process.env.RELEASE_CHANNEL,sourceBranch:process.env.RELEASE_SOURCE_BRANCH,sourceDir:path.resolve(process.env.SOURCE_DIR||loaded.source_directory),sourceManifestPath,outputDir:path.resolve(process.env.OUTPUT_DIR||"dist/release-metadata")});
    process.stdout.write("Release manifest ready: "+manifest.git_tag+" | schema v"+manifest.target_schema_version+" | "+manifest.files.length+" Apps Script files from source-manifest.json\n");
  }catch(e){process.stderr.write((e&&e.stack)||String(e));process.stderr.write("\n");process.exitCode=1;}
}
module.exports={buildManifest,writeReleaseArtifacts,listAppsScriptFiles,loadSourceManifest};
