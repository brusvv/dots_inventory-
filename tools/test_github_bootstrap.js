#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto");
const source=fs.readFileSync(path.join(__dirname,"bootstrap","00_DI3_GitHubBootstrap.gs"),"utf8");
const context=vm.createContext({
  Object,String,Number,Array,JSON,RegExp,Error,Math,Date,
  Utilities:{
    DigestAlgorithm:{SHA_1:"SHA-1",SHA_256:"SHA-256"},Charset:{UTF_8:"UTF-8"},
    newBlob:value=>({getBytes:()=>Array.from(Buffer.from(String(value),"utf8"))}),
    computeDigest:(algorithm,value)=>Array.from(crypto.createHash(algorithm==="SHA-1"?"sha1":"sha256").update(String(value),"utf8").digest()).map(b=>b>127?b-256:b)
  }
});
vm.runInContext(source,context,{filename:"00_DI3_GitHubBootstrap.gs",timeout:5000});
let passed=0;function test(name,fn){fn();passed++;console.log("PASS "+name);}
const scopes=["https://www.googleapis.com/auth/script.projects","https://www.googleapis.com/auth/script.external_request","https://www.googleapis.com/auth/script.storage","https://www.googleapis.com/auth/drive","https://www.googleapis.com/auth/spreadsheets.currentonly"];
test("fails safely with actionable message when interactive Sheets UI is unavailable",()=>{
 context.SpreadsheetApp={getActiveSpreadsheet:()=>({}),getUi:()=>{throw new Error("Cannot call SpreadsheetApp.getUi() from this context.");}};
 const result=context.di3GitHubBootstrap();
 assert.equal(result.status,"BLOCKED");
 assert.equal(result.write_performed,false);
 assert.match(result.error,/интерактивный UI Google Sheets/);
 assert.match(result.error,/Расширения → Apps Script/);
 delete context.SpreadsheetApp;
});
test("uses a valid ButtonSet for the interactive PAT prompt",()=>{
 let received=null;
 context.SpreadsheetApp={
  getActiveSpreadsheet:()=>({}),
  getUi:()=>({
   ButtonSet:{OK_CANCEL:"OK_CANCEL"},
   Button:{OK:"OK",CANCEL:"CANCEL"},
   prompt:(title,message,buttons)=>{received=buttons;return {getSelectedButton:()=>"CANCEL"};}
  })
 };
 const result=context.di3GitHubBootstrap();
 assert.equal(received,"OK_CANCEL");
 assert.equal(result.status,"CANCELLED");
 assert.equal(result.write_performed,undefined);
 delete context.SpreadsheetApp;
});
test("normalizes Apps Script API file names",()=>{assert.equal(context.di3GitHubBootstrapName_("Code.gs"),"Code");assert.equal(context.di3GitHubBootstrapName_("appsscript"),"appsscript");});
test("fingerprint is order-independent and source-sensitive",()=>{
 const a=[{name:"A",type:"SERVER_JS",source:"one"},{name:"appsscript",type:"JSON",source:"{}"}];
 const b=[a[1],a[0]];assert.equal(context.di3GitHubBootstrapFingerprint_(a),context.di3GitHubBootstrapFingerprint_(b));
 assert.notEqual(context.di3GitHubBootstrapFingerprint_(a),context.di3GitHubBootstrapFingerprint_([{...a[0],source:"two"},a[1]]));
});
test("plans missing OAuth scopes without dropping existing manifest settings or scopes",()=>{
 const original={timeZone:"Europe/Moscow",dependencies:{},exceptionLogging:"STACKDRIVER",oauthScopes:["https://www.googleapis.com/auth/script.projects","https://www.googleapis.com/auth/script.projects.readonly","https://www.googleapis.com/auth/script.external_request","https://www.googleapis.com/auth/drive","https://www.googleapis.com/auth/spreadsheets","https://www.googleapis.com/auth/script.container.ui","https://www.googleapis.com/auth/script.scriptapp"],runtimeVersion:"V8"};
 const files=[{name:"appsscript",type:"JSON",source:JSON.stringify(original)},{name:"Code",type:"SERVER_JS",source:"keep me"}];
 const plan=context.di3GitHubBootstrapPlanScopeRepair_(files);
 assert.ok(plan);
 assert.deepEqual(Array.from(plan.added),["https://www.googleapis.com/auth/script.storage"]);
 const updated=JSON.parse(plan.files.find(f=>f.type==="JSON").source);
 assert.equal(updated.timeZone,"Europe/Moscow");
 assert.equal(updated.runtimeVersion,"V8");
 assert.equal(updated.exceptionLogging,"STACKDRIVER");
 assert.ok(updated.oauthScopes.includes("https://www.googleapis.com/auth/script.projects.readonly"));
 assert.ok(updated.oauthScopes.includes("https://www.googleapis.com/auth/script.container.ui"));
 assert.ok(updated.oauthScopes.includes("https://www.googleapis.com/auth/script.scriptapp"));
 assert.ok(updated.oauthScopes.includes("https://www.googleapis.com/auth/script.storage"));
 assert.equal(plan.files.find(f=>f.name==="Code").source,"keep me");
});
test("does not rewrite a manifest when all Bootstrap scopes are already present",()=>{
 const files=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes})}];
 assert.equal(context.di3GitHubBootstrapPlanScopeRepair_(files),null);
});
test("repairs all missing required scopes while accepting broad spreadsheets scope",()=>{
 const files=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:["https://www.googleapis.com/auth/script.projects","https://www.googleapis.com/auth/script.external_request","https://www.googleapis.com/auth/spreadsheets"]})}];
 const plan=context.di3GitHubBootstrapPlanScopeRepair_(files);
 const manifest=JSON.parse(plan.files[0].source);
 assert.ok(manifest.oauthScopes.includes("https://www.googleapis.com/auth/script.storage"));
 assert.ok(manifest.oauthScopes.includes("https://www.googleapis.com/auth/drive"));
 assert.ok(manifest.oauthScopes.includes("https://www.googleapis.com/auth/spreadsheets"));
 assert.ok(!manifest.oauthScopes.includes("https://www.googleapis.com/auth/spreadsheets.currentonly"));
});
test("checks manifest and all required OAuth scopes",()=>{
 const files=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes})},{name:"Code",type:"SERVER_JS",source:""}];
 assert.doesNotThrow(()=>context.di3GitHubBootstrapCheckProject_(files));
});
test("blocks missing Apps Script write scope",()=>{
 const files=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes.filter(x=>!x.endsWith("/script.projects"))})}];
 assert.throws(()=>context.di3GitHubBootstrapCheckProject_(files),/script.projects/);
});
test("blocks missing Drive or Sheets scope",()=>{
 const noDrive=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes.filter(x=>!x.endsWith("/drive"))})}];
 assert.throws(()=>context.di3GitHubBootstrapCheckProject_(noDrive),/auth\/drive/);
 const noSheets=[{name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes.filter(x=>!x.endsWith("/spreadsheets.currentonly"))})}];
 assert.throws(()=>context.di3GitHubBootstrapCheckProject_(noSheets),/spreadsheets.currentonly/);
});
test("build keeps the existing menu when overwrite is declined (caller must cancel before writes)",()=>{
 const current=[
  {name:"appsscript",type:"JSON",source:JSON.stringify({oauthScopes:scopes}),serverId:"ignored-readonly-field"},
  {name:"00_DI3_AppConfig",type:"SERVER_JS",source:"var DI3_APP_CONFIG={GITHUB_RELEASE:{}};"},
  {name:"22_DI3_MenuAndFilterUtils",type:"SERVER_JS",source:"legacy menu without updater"},
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temporary"},
  {name:"LocalHelper",type:"SERVER_JS",source:"keep"}
 ];
 const modules=[
  {name:"00_DI3_AppConfig.gs",source:"new config"},
  {name:"22_DI3_MenuAndFilterUtils.gs",source:"new menu"},
  {name:"43_DI3_GitHubDeploymentManager.gs",source:"new updater"},
  {name:"48_DI3_GitHubDiagnostics.gs",source:"new diagnostics"}
 ];
 const result=context.di3GitHubBootstrapBuild_(current,modules,{overwriteMenu:false});
 assert.equal(result.added,2);assert.equal(result.changed,0);assert.equal(result.menu_preserved,true);
 const byName=Object.fromEntries(result.files.map(f=>[f.name,f]));
 assert.equal(byName["00_DI3_AppConfig"].source,current[1].source);
 assert.equal(byName["22_DI3_MenuAndFilterUtils"].source,current[2].source);
 assert.equal(byName["LocalHelper"].source,"keep");
 assert.equal(byName["43_DI3_GitHubDeploymentManager"].source,"new updater");
 assert.ok(byName["00_DI3_GitHubBootstrap"]);
 assert.equal(Object.prototype.hasOwnProperty.call(result.files[0],"serverId"),false,"read-only API metadata must be stripped before updateContent");
});
test("adds unique timezone provider while preserving installed AppConfig",()=>{
 const legacyConfig="var DI3_APP_CONFIG={GITHUB_RELEASE:{}}; function di3GetConfiguredTimeZone_(){return \"legacy\";}";
 const current=[{name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temporary"},{name:"00_DI3_AppConfig",type:"SERVER_JS",source:legacyConfig}];
 const modules=[
  {name:"00_DI3_AppConfig.gs",source:"new AppConfig source"},
  {name:"DI3_ConfiguredTimeZoneProvider.gs",source:"function di3ResolveConfiguredTimeZone(){}"}
 ];
 const result=context.di3GitHubBootstrapBuild_(current,modules,{overwriteMenu:false});
 const byName=Object.fromEntries(result.files.map(f=>[f.name,f]));
 assert.equal(result.added,1);
 assert.equal(result.changed,0);
 assert.equal(byName["00_DI3_AppConfig"].source,legacyConfig,"legacy AppConfig remains untouched");
 assert.equal(byName["DI3_ConfiguredTimeZoneProvider"].source,"function di3ResolveConfiguredTimeZone(){}");
});
test("declining a conflicting menu cancels the entire Bootstrap flow",()=>{
 assert.equal(context.di3GitHubBootstrapMenuDecisionRequiresCancel_({prompted:true,overwrite:false}),true);
 assert.equal(context.di3GitHubBootstrapMenuDecisionRequiresCancel_({prompted:true,overwrite:true}),false);
 assert.equal(context.di3GitHubBootstrapMenuDecisionRequiresCancel_({prompted:false,overwrite:false}),false);
 assert.equal(context.di3GitHubBootstrapMenuDecisionRequiresCancel_(null),false);
});
test("downloads raw source files through one ordered fetchAll batch",()=>{
 let captured=null;
 context.UrlFetchApp={fetchAll:requests=>{
  captured=requests;
  return requests.map((r,i)=>({getResponseCode:()=>200,getContentText:()=>"source-"+i}));
 }};
 const items=[{path:"a.gs",url:"https://raw/a"},{path:"b.gs",url:"https://raw/b"}];
 assert.deepEqual(Array.from(context.di3GitHubBootstrapRawBatch_(items,"ghp_test")),["source-0","source-1"]);
 assert.equal(captured.length,2);
 assert.equal(captured[0].headers.Authorization,"Bearer ghp_test");
 assert.equal(captured[1].url,"https://raw/b");
 context.UrlFetchApp.fetchAll=()=>[{getResponseCode:()=>404,getContentText:()=>"not found"},{getResponseCode:()=>200,getContentText:()=>"ok"}];
 assert.throws(()=>context.di3GitHubBootstrapRawBatch_(items,""),/a\.gs \(HTTP 404\)/);
 delete context.UrlFetchApp;
});
test("removes the temporary bootstrap before the single final project write",()=>{
 const files=[
  {name:"appsscript",type:"JSON",source:"{}"},
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temporary"},
  {name:"00_DI3_AppConfig",type:"SERVER_JS",source:"config"},
  {name:"LocalHelper",type:"SERVER_JS",source:"keep"}
 ];
 const result=context.di3GitHubBootstrapFinalize_(files);
 assert.deepEqual(Array.from(result.map(f=>f.name)),["appsscript","00_DI3_AppConfig","LocalHelper"]);
 assert.ok(files.some(f=>f.name==="00_DI3_GitHubBootstrap"),"input is not mutated");
 assert.throws(()=>context.di3GitHubBootstrapFinalize_(files.filter(f=>f.name!=="00_DI3_GitHubBootstrap")),/ровно один временный файл/);
});
test("overwrites an existing menu only when the operator explicitly answers Yes",()=>{
 const current=[
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temporary"},
  {name:"22_DI3_MenuAndFilterUtils",type:"SERVER_JS",source:"legacy menu"}
 ];
 const modules=[{name:"22_DI3_MenuAndFilterUtils.gs",source:"repository menu"}];
 const preserved=context.di3GitHubBootstrapBuild_(current,modules,{overwriteMenu:false});
 assert.equal(preserved.files.find(f=>f.name==="22_DI3_MenuAndFilterUtils").source,"legacy menu");
 const replaced=context.di3GitHubBootstrapBuild_(current,modules,{overwriteMenu:true});
 assert.equal(replaced.files.find(f=>f.name==="22_DI3_MenuAndFilterUtils").source,"repository menu");
 assert.equal(replaced.menu_overwritten,true);
});
test("asks before replacing a different existing menu and honors No",()=>{
 const current=[{name:"22_DI3_MenuAndFilterUtils",type:"SERVER_JS",source:"legacy menu"}];
 const modules=[{name:"22_DI3_MenuAndFilterUtils.gs",source:"repository menu"}];
 let answer="NO",prompted=0;
 const ui={ButtonSet:{YES_NO:"YES_NO"},Button:{YES:"YES",NO:"NO"},alert:(title,message,buttons)=>{prompted++;assert.equal(buttons,"YES_NO");assert.match(message,/Перезаписать существующий файл меню/);return answer;}};
 const no=context.di3GitHubBootstrapAskMenuOverwrite_(ui,current,modules);
 assert.equal(prompted,1);assert.equal(no.prompted,true);assert.equal(no.overwrite,false);
 answer="YES";
 const yes=context.di3GitHubBootstrapAskMenuOverwrite_(ui,current,modules);
 assert.equal(yes.overwrite,true);
});
test("does not ask when the menu is absent or already matches GitHub",()=>{
 const modules=[{name:"22_DI3_MenuAndFilterUtils.gs",source:"same"}];
 const ui={alert:()=>{throw new Error("unexpected prompt");}};
 assert.equal(context.di3GitHubBootstrapAskMenuOverwrite_(ui,[],modules).prompted,false);
 assert.equal(context.di3GitHubBootstrapAskMenuOverwrite_(ui,[{name:"22_DI3_MenuAndFilterUtils",type:"SERVER_JS",source:"same"}],modules).prompted,false);
});
test("updates existing updater modules but rejects duplicate identities",()=>{
 const current=[{name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temp"},{name:"43_DI3_GitHubDeploymentManager",type:"SERVER_JS",source:"old"}];
 const result=context.di3GitHubBootstrapBuild_(current,[{name:"43_DI3_GitHubDeploymentManager.gs",source:"new"}]);
 assert.equal(result.changed,1);assert.equal(result.files.find(f=>f.name==="43_DI3_GitHubDeploymentManager").source,"new");
 assert.throws(()=>context.di3GitHubBootstrapBuild_(current.concat([{...current[1]}]),[{name:"43_DI3_GitHubDeploymentManager.gs",source:"new"}]),/Несколько SERVER_JS/);
});
test("verifies Git blob SHA-1 over exact UTF-8 bytes",()=>{
 const text="Привет, Dots!\n",bytes=Buffer.from(text,"utf8");
 const sha=crypto.createHash("sha1").update(Buffer.concat([Buffer.from("blob "+bytes.length+"\0"),bytes])).digest("hex");
 assert.doesNotThrow(()=>context.di3GitHubBootstrapAssertBlob_(text,sha,"fixture.gs"));
 assert.throws(()=>context.di3GitHubBootstrapAssertBlob_(text,"0".repeat(40),"fixture.gs"),/Git blob SHA-1/);
});

test("clean bootstrap removes every old SERVER_JS file but preserves manifest, HTML and its own launcher",()=>{
 const files=[
  {name:"appsscript",type:"JSON",source:'{"timeZone":"Europe/Moscow"}'},
  {name:"Code",type:"SERVER_JS",source:"old application"},
  {name:"DI3_Bundle",type:"SERVER_JS",source:"old bundle"},
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"temporary launcher"},
  {name:"Sidebar",type:"HTML",source:"<div>keep UI</div>"}
 ];
 const plan=context.di3GitHubBootstrapCleanBase_(files);
 assert.equal(plan.removed,2);
 assert.deepEqual(Array.from(plan.files.map(f=>f.name)),["appsscript","00_DI3_GitHubBootstrap","Sidebar"]);
 assert.equal(plan.files[0].source,'{"timeZone":"Europe/Moscow"}');
 assert.equal(plan.files[2].source,"<div>keep UI</div>");
 assert.equal(files.length,5,"clean planning must not mutate the source snapshot");
});
test("clean bootstrap refuses to run without exactly one manifest and launcher",()=>{
 assert.throws(()=>context.di3GitHubBootstrapCleanBase_([{name:"Code",type:"SERVER_JS",source:"old"}]),/ровно один appsscript.json/);
 assert.throws(()=>context.di3GitHubBootstrapCleanBase_([{name:"appsscript",type:"JSON",source:"{}"}]),/ровно один временный файл/);
 assert.throws(()=>context.di3GitHubBootstrapCleanBase_([
  {name:"appsscript",type:"JSON",source:"{}"},
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"one"},
  {name:"00_DI3_GitHubBootstrap",type:"SERVER_JS",source:"two"}
 ]),/ровно один временный файл/);
});
test("clean bootstrap has a separate explicit entry point",()=>{
 assert.equal(typeof context.di3GitHubCleanBootstrap,"function");
 assert.equal(typeof context.di3GitHubBootstrap,"function");
});

test("normal bootstrap selects updater bootstrap modules while clean bootstrap selects all production modules recursively",()=>{
 const manifest={
  expectedModuleCount:4,
  modules:[
   {path:"src/apps_script/00_DI3_AppConfig.gs"},
   {path:"src/apps_script/github_updater/00_DI3_GitHubStartup.gs"},
   {path:"src/apps_script/application/catalog/maintenance/DI3_ProductDiameterRepair.gs"},
   {path:"src/apps_script/domain/fifo/replay/06_DI3_FifoReplayCore.gs"}
  ],
  bootstrapModules:[
   "src/apps_script/00_DI3_AppConfig.gs",
   "src/apps_script/github_updater/00_DI3_GitHubStartup.gs"
  ]
 };
 const normal=context.di3GitHubBootstrapSelectModulePaths_(manifest,false);
 const clean=context.di3GitHubBootstrapSelectModulePaths_(manifest,true);
 assert.equal(normal.length,2);
 assert.equal(clean.length,4);
 assert.ok(clean.some(p=>p.includes("/application/catalog/maintenance/")));
 assert.ok(clean.some(p=>p.includes("/domain/fifo/replay/")));
 assert.equal(clean[2].split("/").pop(),"DI3_ProductDiameterRepair.gs","nested source paths are flattened to Apps Script file basenames at upload");
});
test("full clean source selection blocks incomplete, duplicate and undeclared modules",()=>{
 assert.throws(()=>context.di3GitHubBootstrapSelectModulePaths_({expectedModuleCount:2,modules:[{path:"src/apps_script/A.gs"}],bootstrapModules:["src/apps_script/A.gs"]},true),/expectedModuleCount/);
 assert.throws(()=>context.di3GitHubBootstrapSelectModulePaths_({expectedModuleCount:2,modules:[{path:"src/apps_script/A.gs"},{path:"src/apps_script/sub/A.gs"}],bootstrapModules:[]},true),/Повтор basename/);
 assert.throws(()=>context.di3GitHubBootstrapSelectModulePaths_({expectedModuleCount:1,modules:[{path:"src/apps_script/A.gs"}],bootstrapModules:["src/apps_script/Missing.gs"]},false),/отсутствует в production/);
});
console.log("\n"+passed+" GitHub Bootstrap tests passed.");
