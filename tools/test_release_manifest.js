#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const {buildManifest,writeReleaseArtifacts,listAppsScriptFiles}=require("./build_release_manifest");
const {copyReleaseSources}=require("./copy_release_sources");
const hash=x=>crypto.createHash("sha256").update(x).digest("hex");
function fixture(fn){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"dots-release-test-")),sourceDir=path.join(root,"src","apps_script"),toolsDir=path.join(root,"tools","build");
  fs.mkdirSync(path.join(sourceDir,"github_updater"),{recursive:true});fs.mkdirSync(toolsDir,{recursive:true});
  const sources={"src/apps_script/00_DI3_AppConfig.gs":'var DI3_APP_CONFIG = { TIME_ZONE: "Europe/Moscow" };',"src/apps_script/33_DI3_SchemaVersioning.gs":"var DI3_SCHEMA_VERSION = 4;","src/apps_script/01_Module.gs":"function alpha() { return 1; }\n","src/apps_script/github_updater/43_Updater.gs":"function updater() { return 2; }\n"};
  for(const [p,s] of Object.entries(sources)){const f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);}
  fs.writeFileSync(path.join(sourceDir,"README.md"),"# docs not shipped\n");
  const sourceManifestPath=path.join(toolsDir,"source-manifest.json");
  fs.writeFileSync(sourceManifestPath,JSON.stringify({format:"dots-inventory-apps-script-source-manifest/v1",sourceRoot:"src/apps_script",expectedModuleCount:4,modules:Object.keys(sources).map(p=>({path:p,role:"application"})),bootstrapModules:["src/apps_script/github_updater/43_Updater.gs"],exclusions:{testFilePattern:"(?:Tests|Test)\\.gs$",runtimeProbeFiles:[]}},null,2));
  try{fn({root,sourceDir,sourceManifestPath,sources});}finally{fs.rmSync(root,{recursive:true,force:true});}
}
const base={repository:"brusvv/dots_inventory-",commit:"a".repeat(40),tag:"dots-inventory-v4.0.0",channel:"stable",sourceBranch:"main"};
let passed=0;function test(n,fn){fn();passed++;process.stdout.write("PASS "+n+"\n");}
fixture(({root,sourceDir,sourceManifestPath,sources})=>{
  const opts={...base,sourceDir,sourceManifestPath};
  test("deterministic pinned manifest uses source manifest",()=>{const a=buildManifest(opts),b=buildManifest(opts);assert.deepEqual(a,b);assert.equal(a.files.length,4);assert.equal(a.minimum_updater_version,"0.3.0");assert.equal(a.source_manifest,"tools/build/source-manifest.json");assert.ok(a.files.some(f=>f.source_path==="src/apps_script/github_updater/43_Updater.gs"));});
  test("nested raw URL and SHA-256 are correct",()=>{const f=buildManifest(opts).files.find(x=>x.name==="43_Updater.gs");assert.match(f.raw_url,/src\/apps_script\/github_updater\/43_Updater\.gs$/);assert.equal(f.sha256,hash(fs.readFileSync(path.join(root,f.source_path))));});
  test("README is not included in release payload",()=>assert.ok(buildManifest(opts).files.every(f=>!f.name.toLowerCase().includes("readme"))));
  test("writes manifest and detached checksums",()=>{const out=path.join(root,"meta"),m=writeReleaseArtifacts({...opts,outputDir:out}),bytes=fs.readFileSync(path.join(out,"release-manifest.json"));assert.equal(fs.readFileSync(path.join(out,"release-manifest.sha256"),"utf8").split(/\s+/)[0],hash(bytes));assert.ok(fs.readFileSync(path.join(out,"SHA256SUMS.txt"),"utf8").includes(m.files[0].sha256));});
  test("bundle copier flattens nested files and verifies bytes",()=>{const meta=path.join(root,"meta");writeReleaseArtifacts({...opts,outputDir:meta});const out=path.join(root,"bundle","Apps_Script");const r=copyReleaseSources({manifestPath:path.join(meta,"release-manifest.json"),outputDir:out,repoRoot:root});assert.equal(r.file_count,4);assert.equal(fs.readFileSync(path.join(out,"43_Updater.gs"),"utf8"),sources["src/apps_script/github_updater/43_Updater.gs"]);});
});
fixture(({sourceDir,sourceManifestPath})=>{
  const o={...base,sourceDir,sourceManifestPath};
  test("rejects invalid tag",()=>assert.throws(()=>buildManifest({...o,tag:"main"}),/Тег релиза/));
  test("builds Preview from feature branch",()=>{const m=buildManifest({...o,tag:"dots-inventory-v4.1.0-preview.1",channel:"preview",sourceBranch:"feature/new"});assert.equal(m.release_channel,"preview");});
  test("rejects Preview from main or unsupported branch",()=>{assert.throws(()=>buildManifest({...o,tag:"dots-inventory-v4.1.0-preview.1",channel:"preview",sourceBranch:"main"}),/исходная ветка/);assert.throws(()=>buildManifest({...o,tag:"dots-inventory-v4.1.0-preview.1",channel:"preview",sourceBranch:"bugfix/new"}),/исходная ветка/);});
  test("rejects stable from feature branch and channel mismatch",()=>{assert.throws(()=>buildManifest({...o,sourceBranch:"feature/work"}),/из main/);assert.throws(()=>buildManifest({...o,channel:"preview",sourceBranch:"feature/work"}),/не соответствует/);});
  test("rejects abbreviated SHA and invalid repository",()=>{assert.throws(()=>buildManifest({...o,commit:"abc"}),/полный 40-символьный/);assert.throws(()=>buildManifest({...o,repository:"bad"}),/owner\/repository/);});
  test("rejects missing config and missing schema version",()=>{fs.unlinkSync(path.join(sourceDir,"00_DI3_AppConfig.gs"));assert.throws(()=>buildManifest(o),/не найден/);});
});
fixture(({sourceDir,sourceManifestPath})=>{
  const o={...base,sourceDir,sourceManifestPath};
  test("rejects missing schema version",()=>{const p=path.join(sourceDir,"33_DI3_SchemaVersioning.gs");fs.writeFileSync(p,"var CURRENT_SCHEMA = 4;");assert.throws(()=>buildManifest(o),/DI3_SCHEMA_VERSION/);});
  test("rejects invalid timezone",()=>{fs.writeFileSync(path.join(sourceDir,"00_DI3_AppConfig.gs"),'var DI3_APP_CONFIG = { TIME_ZONE: "Mars/Olympus_Mons" };');assert.throws(()=>buildManifest(o),/корректным идентификатором IANA/);});
  test("rejects unlisted nested source file",()=>{fs.writeFileSync(path.join(sourceDir,"github_updater","99_Unlisted.gs"),"function x(){}");assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/Не включены в manifest/);});
  test("rejects expected count drift",()=>{const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));m.expectedModuleCount++;fs.writeFileSync(sourceManifestPath,JSON.stringify(m));assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/expectedModuleCount/);});
  test("rejects duplicate flattened filenames",()=>{fs.writeFileSync(path.join(sourceDir,"github_updater","01_Module.gs"),"function dup(){}");const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));m.modules.push({path:"src/apps_script/github_updater/01_Module.gs",role:"application"});m.expectedModuleCount++;fs.writeFileSync(sourceManifestPath,JSON.stringify(m));assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/Имена Apps Script файлов/);});
  test("rejects empty modules",()=>{const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));m.modules=[];m.expectedModuleCount=0;fs.writeFileSync(sourceManifestPath,JSON.stringify(m));assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/непустой modules/);});
});

fixture(({sourceDir,sourceManifestPath})=>{
  const o={...base,sourceDir,sourceManifestPath};
  test("excludes test modules using manifest testFilePattern",()=>{
    fs.writeFileSync(path.join(sourceDir,"02_ModuleTests.gs"),"function testOnly(){}");
    assert.equal(listAppsScriptFiles(sourceDir,sourceManifestPath).length,4);
    assert.equal(buildManifest(o).files.length,4);
  });
  test("does not exclude non-matching source names",()=>{
    fs.writeFileSync(path.join(sourceDir,"03_TestingHelper.gs"),"function helper(){}");
    assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/Не включены в manifest/);
  });
});
fixture(({sourceDir,sourceManifestPath})=>{
  test("preserves explicit runtime probe exclusions",()=>{
    const probe="src/apps_script/47_DI3_RuntimeProbe.gs";
    fs.writeFileSync(path.join(sourceDir,"47_DI3_RuntimeProbe.gs"),"function probe(){}");
    const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));
    m.exclusions.runtimeProbeFiles.push(probe);
    fs.writeFileSync(sourceManifestPath,JSON.stringify(m));
    assert.equal(listAppsScriptFiles(sourceDir,sourceManifestPath).length,4);
  });
  test("fails closed when a declared production module matches testFilePattern",()=>{
    const p="src/apps_script/02_DeclaredTests.gs";
    fs.writeFileSync(path.join(sourceDir,"02_DeclaredTests.gs"),"function production(){}");
    const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));
    m.modules.push({path:p,role:"application"});
    m.expectedModuleCount++;
    fs.writeFileSync(sourceManifestPath,JSON.stringify(m));
    assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/Отсутствуют:.*02_DeclaredTests\.gs/);
  });
});
fixture(({sourceManifestPath,sourceDir})=>{
  test("rejects invalid testFilePattern",()=>{
    const m=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));
    m.exclusions.testFilePattern="[";
    fs.writeFileSync(sourceManifestPath,JSON.stringify(m));
    assert.throws(()=>listAppsScriptFiles(sourceDir,sourceManifestPath),/Некорректный exclusions\.testFilePattern/);
  });
});
test("checked-in source manifest matches the complete repository source tree",()=>{
  const sourceManifestPath=path.join(__dirname,"build","source-manifest.json");
  const manifest=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));
  const files=listAppsScriptFiles();
  assert.equal(files.length,manifest.expectedModuleCount);
  assert.deepEqual(files.map(x=>x.source_path),manifest.modules.map(x=>x.path));
  assert.ok(files.every(x=>!/(?:Tests|Test)\.gs$/.test(path.basename(x.source_path))));test("checked-in source manifest matches the complete repository source tree",()=>{
  const sourceManifestPath=path.join(__dirname,"build","source-manifest.json");
  const manifest=JSON.parse(fs.readFileSync(sourceManifestPath,"utf8"));
  const files=listAppsScriptFiles();
  assert.equal(files.length,manifest.expectedModuleCount);
  assert.deepEqual(files.map(x=>x.source_path),manifest.modules.map(x=>x.path));
  assert.ok(files.every(x=>!/(?:Tests|Test)\.gs$/.test(path.basename(x.source_path))));
  const release=buildManifest({...base,sourceDir:path.join(__dirname,"..","src","apps_script")});
  assert.equal(release.files.length,manifest.expectedModuleCount);
  assert.deepEqual(release.files.map(x=>x.source_path),manifest.modules.map(x=>x.path));
  assert.ok(release.files.every(x=>/^[a-f0-9]{64}$/.test(x.sha256)));
});

process.stdout.write("\n"+passed+" release-manifest tests passed.\n");
