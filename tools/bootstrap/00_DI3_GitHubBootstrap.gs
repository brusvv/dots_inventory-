/**
 * Temporary one-file installer for the Dots Inventory GitHub Updater.
 * Add as 00_DI3_GitHubBootstrap.gs to an existing bound project.
 * Run di3GitHubBootstrap() for a normal install or di3GitHubCleanBootstrap() to replace all old SERVER_JS files.
 * Both modes preserve appsscript.json and non-SERVER_JS files, back up the source, verify the final write, and remove this launcher.
 */
var DI3_GITHUB_BOOTSTRAP_CONFIG = Object.freeze({
  REPOSITORY: "brusvv/dots_inventory-",
  SOURCE_BRANCH: "feature/apps-script-modular-architecture",
  TOKEN_PROPERTY: "DI3_GITHUB_READ_TOKEN",
  TEMP_FILE_NAME: "00_DI3_GitHubBootstrap",
  BACKUP_PREFIX: "DotsInventory_GitHubBootstrap_Source_",
  MAX_BACKUP_BYTES: 10000000
});

function di3GitHubBootstrap() { return di3GitHubBootstrapRun_(false); }

function di3GitHubCleanBootstrap() { return di3GitHubBootstrapRun_(true); }

function di3GitHubBootstrapRun_(cleanMode) {
  var entryPoint=cleanMode?"di3GitHubCleanBootstrap()":"di3GitHubBootstrap()";
  var ui=null,backupUrl="",manifestWriteStarted=false,writeStarted=false,installVerified=false;
  try{
    if(!SpreadsheetApp.getActiveSpreadsheet())throw new Error("Bootstrap должен запускаться из Apps Script-проекта, привязанного к целевой Google Sheets.");
    try{ui=SpreadsheetApp.getUi();}catch(uiError){
      throw new Error("Для Bootstrap требуется интерактивный UI Google Sheets. Открой целевую таблицу → Расширения → Apps Script и запусти "+entryPoint+" из редактора связанного проекта. Не запускай его из триггера, Apps Script API, веб-приложения или standalone-проекта. Исходники ещё не изменялись.");
    }
    var prompt=ui.prompt(cleanMode?"Dots Inventory · Clean Bootstrap":"Dots Inventory · GitHub Bootstrap",
      "Вставь GitHub PAT. Для публичного репозитория поле можно оставить пустым; для приватного нужен Contents: Read. Вводимый токен виден в prompt. После успешной установки он сохраняется в Script Properties.",
      ui.ButtonSet.OK_CANCEL);
    if(prompt.getSelectedButton()!==ui.Button.OK)return {status:"CANCELLED"};
    var supplied=String(prompt.getResponseText()||"").trim();
    if(supplied&&(supplied.length<20||supplied.length>512||/\s/.test(supplied))){ui.alert("GitHub Bootstrap","Некорректный формат token. Ничего не сохранено.",ui.ButtonSet.OK);return {status:"INVALID_TOKEN"};}
    var scriptId=String(ScriptApp.getScriptId()||"");
    if(!scriptId)throw new Error("Не удалось определить Script ID.");
    var oauth=ScriptApp.getOAuthToken();
    if(!oauth)throw new Error("Не получен OAuth token Apps Script.");
    var initial=di3GitHubBootstrapRead_(scriptId,oauth);
    var scopeRepair=di3GitHubBootstrapPlanScopeRepair_(initial.files);
    if(scopeRepair){
      manifestWriteStarted=true;
      di3GitHubBootstrapWrite_(scriptId,oauth,scopeRepair.files);
      var scopeAfter=di3GitHubBootstrapRead_(scriptId,oauth);
      if(di3GitHubBootstrapFingerprint_(scopeAfter.files)!==scopeRepair.fingerprint)throw new Error("OAuth scope repair не прошёл read-back проверку. Проверь appsscript.json; исходники Updater не устанавливались.");
      var scopeMessage=[
        "Bootstrap автоматически добавил в appsscript.json следующие OAuth scopes:",
        scopeRepair.added.map(function(x){return "• "+x;}).join("\n"),
        "",
        "Manifest сохранён и проверен через Apps Script API.",
        "Теперь повторно запусти "+entryPoint+" из редактора Apps Script.",
        "Google должен запросить новые разрешения — подтверди их, чтобы продолжить установку.",
        "",
        "Исходники GitHub Updater не устанавливались и не изменялись."
      ].join("\n");
      ui.alert("GitHub Bootstrap · требуется авторизация",scopeMessage,ui.ButtonSet.OK);
      return {status:"SCOPES_ADDED_REAUTH_REQUIRED",added_scopes:scopeRepair.added,manifest_updated:true,source_install_started:false};
    }
    di3GitHubBootstrapCheckProject_(initial.files);
    var props=PropertiesService.getScriptProperties();
    var token=supplied||String(props.getProperty(DI3_GITHUB_BOOTSTRAP_CONFIG.TOKEN_PROPERTY)||"");
    var source=di3GitHubBootstrapResolve_(token,cleanMode);
    var cleanPlan=cleanMode?di3GitHubBootstrapCleanBase_(initial.files):{files:initial.files,removed:0};
    var menuDecision=cleanMode?{prompted:false,overwrite:true}:di3GitHubBootstrapAskMenuOverwrite_(ui,initial.files,source.modules);
    if(di3GitHubBootstrapMenuDecisionRequiresCancel_(menuDecision)){
      ui.alert("GitHub Bootstrap · установка отменена",
        "Ты отказался от замены существующего меню. Bootstrap полностью остановлен: ни один исходник не записан; резервная копия не создавалась.",
        ui.ButtonSet.OK);
      return {status:"CANCELLED_MENU_CONFLICT",write_performed:false,backup_created:false};
    }
    var staged=di3GitHubBootstrapBuild_(cleanPlan.files,source.modules,{overwriteMenu:cleanMode||menuDecision.overwrite});
    staged.removed_old_scripts=cleanPlan.removed;
    var initialFp=di3GitHubBootstrapFingerprint_(initial.files);
    // Bootstrap is a temporary launcher, not part of the installed application.
    // Omit it from the only updateContent call instead of writing it and deleting it later.
    var finalFiles=di3GitHubBootstrapFinalize_(staged.files);
    var finalFp=di3GitHubBootstrapFingerprint_(finalFiles);
    var backup=di3GitHubBootstrapBackup_(scriptId,initial.files,source);
    backupUrl=backup.url;
    var message=["Ветка: "+source.branch,"Commit: "+source.commit,
      (cleanMode?"Полных production-модулей приложения: ":"Файлов bootstrapModules: ")+source.modules.length,
      "Добавлено: "+staged.added+" · обновлено: "+staged.changed,
      cleanMode?"РЕЖИМ CLEAN: будет удалено старых SERVER_JS файлов: "+cleanPlan.removed:"",
      cleanMode?"Все старые серверные скрипты будут заменены полным набором production-модулей приложения из выбранного commit.":"",
      cleanMode?"appsscript.json и файлы других типов (например HTML) сохраняются.":"",
      cleanMode?"Данные таблицы, Script Properties, триггеры и deployments не изменяются.":"",
      cleanMode?"":("Меню: "+(staged.menu_overwritten?"заменено по твоему согласию":staged.menu_preserved?"сохранено без изменений":"установлено")),
      !cleanMode&&staged.menu_preserved?"Содержимое меню и доступность его команд останутся прежними; остальные модули будут установлены.":"",
      "Проверенная резервная копия: "+backup.url,
      "Будет выполнена одна запись итогового проекта без временного Bootstrap и одна read-back проверка.",
      "Заменяются только исходники SERVER_JS; данные таблицы не затрагиваются.","Продолжить?"].filter(function(x){return x!=="";}).join("\n");
    var confirmTitle=cleanMode?"CLEAN BOOTSTRAP · подтверждение очистки и установки":"GitHub Bootstrap · подтверждение";
    if(ui.alert(confirmTitle,message,ui.ButtonSet.YES_NO)!==ui.Button.YES)return {status:"CANCELLED",write_performed:false,backup:backup};
    di3GitHubBootstrapAssertBranch_(token,source.branch,source.commit);
    var before=di3GitHubBootstrapRead_(scriptId,oauth);
    if(di3GitHubBootstrapFingerprint_(before.files)!==initialFp)throw new Error("Проект изменился после резервного копирования. Запись отменена.");
    writeStarted=true;
    di3GitHubBootstrapWrite_(scriptId,oauth,finalFiles);
    var afterWrite=di3GitHubBootstrapRead_(scriptId,oauth);
    if(di3GitHubBootstrapFingerprint_(afterWrite.files)!==finalFp)throw new Error("Итоговый проект не прошёл read-back проверку. Не запускай Bootstrap повторно; проверь проект и backup.");
    installVerified=true;
    if(supplied)props.setProperty(DI3_GITHUB_BOOTSTRAP_CONFIG.TOKEN_PROPERTY,supplied);
    props.setProperty("DI3_GITHUB_BOOTSTRAP_INSTALLED_COMMIT",source.commit);
    props.setProperty("DI3_GITHUB_BOOTSTRAP_INSTALLED_BRANCH",source.branch);
    var successMessage=(cleanMode?"Clean Bootstrap завершён: старые серверные скрипты удалены, Bootstrap установлен и проверен.":"Updater Bootstrap установлен и проверен.")+"\nУдалено старых SERVER_JS: "+cleanPlan.removed+"\nCommit: "+source.commit+"\nМодулей: "+source.modules.length+"\nВременный Bootstrap не записывался в итоговый проект.\nРезервная копия: "+backup.url;
    successMessage+=staged.menu_preserved?"\n\nСуществующее меню оставлено без изменений. Доступность команд Updater в меню не менялась.":"\n\nОбнови таблицу и открой Dev → Обновление скриптов.";
    ui.alert(cleanMode?"Clean Bootstrap · готово":"GitHub Bootstrap · готово",successMessage,ui.ButtonSet.OK);
    return {status:cleanMode?"CLEAN_BOOTSTRAPPED_AND_VERIFIED":"BOOTSTRAPPED_AND_VERIFIED",clean_mode:cleanMode,removed_old_scripts:cleanPlan.removed,write_performed:true,script_id:scriptId,commit:source.commit,module_count:source.modules.length,backup_url:backup.url,bootstrap_removed:true,bootstrap_written:false,token_saved:Boolean(supplied),menu_preserved:staged.menu_preserved};
  }catch(error){
    var msg=error&&error.message?String(error.message):"Неизвестная ошибка Bootstrap.";
    if(backupUrl)msg+="\n\nРезервная копия: "+backupUrl;
    msg+=writeStarted?(installVerified?"\n\nUpdater прошёл первую проверку. Не повторяй установку до проверки текущего проекта.":"\n\nРезультат записи не подтверждён. Не повторяй установку до проверки текущего проекта."):manifestWriteStarted?"\n\nИзменение appsscript.json уже начиналось. Проверь manifest через Apps Script API перед повторным запуском; исходники Updater не устанавливались.":"\n\nЗапись исходников не начиналась.";
    try{ui.alert(cleanMode?"Clean Bootstrap · остановлен":"GitHub Bootstrap · остановлен",msg,ui.ButtonSet.OK);}catch(ignoreUi){}
    try{console.error(msg);}catch(ignoreLog){}
    return {status:writeStarted?"WRITE_RESULT_REQUIRES_CHECK":manifestWriteStarted?"SCOPE_REPAIR_RESULT_REQUIRES_CHECK":"BLOCKED",write_performed:writeStarted?"UNKNOWN_OR_PARTIAL":manifestWriteStarted?"MANIFEST_REPAIR_UNKNOWN_OR_PARTIAL":false,backup_url:backupUrl||null,error:msg};
  }
}

function di3GitHubBootstrapResolve_(token,includeAllModules){
  var c=DI3_GITHUB_BOOTSTRAP_CONFIG,branchPath=c.SOURCE_BRANCH.split("/").map(encodeURIComponent).join("/");
  var ref=di3GitHubBootstrapJson_("https://api.github.com/repos/"+c.REPOSITORY+"/git/ref/heads/"+branchPath,token);
  var commit=String(ref&&ref.object&&ref.object.sha||"");
  if(!/^[0-9a-f]{40}$/i.test(commit))throw new Error("GitHub не вернул полный commit SHA.");
  var tree=di3GitHubBootstrapJson_("https://api.github.com/repos/"+c.REPOSITORY+"/git/trees/"+commit+"?recursive=1",token);
  if(!tree||tree.truncated||!Array.isArray(tree.tree))throw new Error("Git tree отсутствует или усечён.");
  var byPath={};tree.tree.forEach(function(e){if(e&&e.path)byPath[e.path]=e;});
  var manifestPath="tools/build/source-manifest.json",manifestEntry=byPath[manifestPath];
  if(!manifestEntry||manifestEntry.type!=="blob"||manifestEntry.mode!=="100644")throw new Error("В Git tree отсутствует source-manifest.json.");
  var manifestText=di3GitHubBootstrapRaw_("https://raw.githubusercontent.com/"+c.REPOSITORY+"/"+commit+"/"+manifestPath,token);
  di3GitHubBootstrapAssertBlob_(manifestText,manifestEntry.sha,manifestPath);
  var manifest=JSON.parse(manifestText);
  if(manifest.format!=="dots-inventory-apps-script-source-manifest/v1"||manifest.sourceRoot!=="src/apps_script"||!Array.isArray(manifest.bootstrapModules)||!Array.isArray(manifest.modules)||Number(manifest.expectedModuleCount)!==manifest.modules.length)throw new Error("Неподдерживаемый source manifest или expectedModuleCount не совпадает.");
  var declared={};manifest.modules.forEach(function(m){if(m&&m.path)declared[String(m.path)]=true;});
  manifest.bootstrapModules.forEach(function(p){if(!declared[String(p)])throw new Error("Bootstrap module отсутствует в production modules[]: "+p);});
  var required=[
    "src/apps_script/00_DI3_AppConfig.gs","src/apps_script/infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs","src/apps_script/22_DI3_MenuAndFilterUtils.gs",
    "src/apps_script/github_updater/00_DI3_GitHubStartup.gs",
    "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs",
    "src/apps_script/github_updater/43_DI3_GitHubSourceFingerprint.gs",
    "src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs",
    "src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs",
    "src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs",
    "src/apps_script/github_updater/47_DI3_GitHubTokenSettings.gs",
    "src/apps_script/github_updater/48_DI3_GitHubDiagnostics.gs"];
  required.forEach(function(p){if(manifest.bootstrapModules.indexOf(p)<0)throw new Error("В bootstrapModules отсутствует "+p);});
  var selectedPaths=di3GitHubBootstrapSelectModulePaths_(manifest,Boolean(includeAllModules));
  var names={},modulePaths=selectedPaths.map(function(p){
    p=String(p||"").replace(/\\/g,"/");
    if(p.indexOf("src/apps_script/")!==0||!p.endsWith(".gs")||p.split("/").some(function(x){return !x||x==="."||x==="..";}))throw new Error("Недопустимый путь bootstrap module: "+p);
    var name=p.substring(p.lastIndexOf("/")+1),key=name.toLowerCase();
    if(names[key])throw new Error("Повтор basename среди "+(includeAllModules?"production modules":"bootstrapModules")+": "+name);names[key]=true;
    var entry=byPath[p];if(!entry||entry.type!=="blob"||entry.mode!=="100644")throw new Error("Нет обычного Git blob для "+p);
    return {name:name,path:p,sha:entry.sha,url:"https://raw.githubusercontent.com/"+c.REPOSITORY+"/"+commit+"/"+p.split("/").map(encodeURIComponent).join("/")};
  });
  // Download immutable source blobs concurrently; verify every response before staging.
  var responses=di3GitHubBootstrapRawBatch_(modulePaths,token);
  var modules=modulePaths.map(function(item,index){
    var text=responses[index];
    di3GitHubBootstrapAssertBlob_(text,item.sha,item.path);
    return {name:item.name,source:text,source_path:item.path};
  });
  return {branch:c.SOURCE_BRANCH,commit:commit,modules:modules};
}
function di3GitHubBootstrapSelectModulePaths_(manifest,includeAllModules){
  if(!manifest||!Array.isArray(manifest.modules)||!Array.isArray(manifest.bootstrapModules))throw new Error("Source manifest не содержит modules[] и bootstrapModules[].");
  var production=manifest.modules.map(function(m){return String(m&&m.path||"");});
  if(production.some(function(p){return !p;}))throw new Error("Production manifest содержит модуль без path.");
  if(Number(manifest.expectedModuleCount)!==production.length)throw new Error("expectedModuleCount не совпадает с modules[].");
  var selected=includeAllModules?production:manifest.bootstrapModules.map(function(p){return String(p||"");});
  if(!selected.length)throw new Error("Список модулей для установки пуст.");
  var seenPaths={},seenNames={};
  selected.forEach(function(p){
    if(p.indexOf("src/apps_script/")!==0||!p.endsWith(".gs")||p.split("/").some(function(x){return !x||x==="."||x==="..";}))throw new Error("Недопустимый путь source module: "+p);
    if(seenPaths[p])throw new Error("Повтор пути source module: "+p);
    seenPaths[p]=true;
    var name=p.substring(p.lastIndexOf("/")+1),key=name.toLowerCase();
    if(seenNames[key])throw new Error("Повтор basename среди "+(includeAllModules?"production modules":"bootstrapModules")+": "+name);
    seenNames[key]=true;
  });
  var declared={};production.forEach(function(p){declared[p]=true;});
  selected.forEach(function(p){if(!declared[p])throw new Error("Выбранный модуль отсутствует в production modules[]: "+p);});
  return selected;
}

function di3GitHubBootstrapAssertBranch_(token,branch,commit){
  var p=branch.split("/").map(encodeURIComponent).join("/");
  var r=di3GitHubBootstrapJson_("https://api.github.com/repos/"+DI3_GITHUB_BOOTSTRAP_CONFIG.REPOSITORY+"/git/ref/heads/"+p,token);
  if(String(r&&r.object&&r.object.sha||"")!==commit)throw new Error("Ветка GitHub изменилась во время Bootstrap. Повтори запуск после проверки нового commit.");
}
function di3GitHubBootstrapRaw_(url,token){
  var h={Accept:"text/plain"};if(token)h.Authorization="Bearer "+token;
  var r=UrlFetchApp.fetch(url,{method:"get",headers:h,muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw new Error("GitHub raw source недоступен (HTTP "+r.getResponseCode()+"). Проверь token и доступ к репозиторию.");
  return r.getContentText();
}
function di3GitHubBootstrapRawBatch_(items,token){
  var requests=items.map(function(item){
    var headers={Accept:"text/plain"};
    if(token)headers.Authorization="Bearer "+token;
    return {url:item.url,method:"get",headers:headers,muteHttpExceptions:true,followRedirects:false};
  });
  var responses=UrlFetchApp.fetchAll(requests);
  if(!Array.isArray(responses)||responses.length!==items.length)throw new Error("GitHub raw batch вернул неполный набор файлов.");
  return responses.map(function(response,index){
    var code=response.getResponseCode();
    if(code!==200)throw new Error("GitHub raw source недоступен для "+items[index].path+" (HTTP "+code+"). Проверь token и доступ к репозиторию.");
    return response.getContentText();
  });
}
function di3GitHubBootstrapJson_(url,token){
  var h={Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};if(token)h.Authorization="Bearer "+token;
  var r=UrlFetchApp.fetch(url,{method:"get",headers:h,muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw new Error("GitHub API недоступен (HTTP "+r.getResponseCode()+"). Проверь token и доступ к репозиторию.");
  try{return JSON.parse(r.getContentText());}catch(e){throw new Error("GitHub API вернул некорректный JSON.");}
}
function di3GitHubBootstrapAssertBlob_(source,expected,label){
  var size=Utilities.newBlob(source).getBytes().length,payload="blob "+size+"\u0000"+source;
  var digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,payload,Utilities.Charset.UTF_8);
  if(di3GitHubBootstrapHex_(digest).toLowerCase()!==String(expected||"").toLowerCase())throw new Error("Git blob SHA-1 не совпал: "+label);
}
function di3GitHubBootstrapHex_(bytes){return bytes.map(function(b){var n=b<0?b+256:b;return ("0"+n.toString(16)).slice(-2);}).join("");}
function di3GitHubBootstrapSha256_(source){return di3GitHubBootstrapHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,source,Utilities.Charset.UTF_8));}
function di3GitHubBootstrapRead_(scriptId,oauth){
  var url="https://script.googleapis.com/v1/projects/"+encodeURIComponent(scriptId)+"/content";
  var r=UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+oauth,Accept:"application/json"},muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw new Error("Apps Script API projects.getContent вернул HTTP "+r.getResponseCode()+". Проверь включение API и scopes.");
  var data=JSON.parse(r.getContentText());if(!Array.isArray(data.files))throw new Error("Apps Script API не вернул files[].");
  if(data.scriptId&&String(data.scriptId)!==String(scriptId))throw new Error("Apps Script API вернул содержимое другого Script ID.");
  return {files:data.files};
}
function di3GitHubBootstrapPlanScopeRepair_(files){
  var manifests=files.filter(function(f){return f&&f.type==="JSON"&&di3GitHubBootstrapName_(f.name)==="appsscript";});
  if(manifests.length!==1)throw new Error("Нужен ровно один фактический appsscript.json. Bootstrap не создаёт и не заменяет его.");
  var current=manifests[0],manifest=JSON.parse(String(current.source||"")),scopes=Array.isArray(manifest.oauthScopes)?manifest.oauthScopes.slice():[];
  var required=[
    "https://www.googleapis.com/auth/script.storage",
    "https://www.googleapis.com/auth/drive"
  ];
  required.forEach(function(scope){if(scopes.indexOf(scope)<0)scopes.push(scope);});
  if(scopes.indexOf("https://www.googleapis.com/auth/spreadsheets")<0&&scopes.indexOf("https://www.googleapis.com/auth/spreadsheets.currentonly")<0){
    scopes.push("https://www.googleapis.com/auth/spreadsheets.currentonly");
  }
  var before=Array.isArray(manifest.oauthScopes)?manifest.oauthScopes:[];
  var added=scopes.filter(function(scope){return before.indexOf(scope)<0;});
  if(!added.length)return null;
  manifest.oauthScopes=scopes;
  var updated=files.map(function(f){return {name:String(f.name||""),type:String(f.type||""),source:String(f.source||"")};});
  var target=updated.filter(function(f){return f.type==="JSON"&&di3GitHubBootstrapName_(f.name)==="appsscript";})[0];
  target.source=JSON.stringify(manifest,null,2);
  return {files:updated,added:added,fingerprint:di3GitHubBootstrapFingerprint_(updated)};
}
function di3GitHubBootstrapCheckProject_(files){
  var manifests=files.filter(function(f){return f&&f.type==="JSON"&&di3GitHubBootstrapName_(f.name)==="appsscript";});
  if(manifests.length!==1)throw new Error("Нужен ровно один фактический appsscript.json. Bootstrap не создаёт и не заменяет его.");
  var m=JSON.parse(String(manifests[0].source||"")),s=Array.isArray(m.oauthScopes)?m.oauthScopes:[];
  ["https://www.googleapis.com/auth/script.projects","https://www.googleapis.com/auth/script.external_request","https://www.googleapis.com/auth/script.storage"].forEach(function(x){if(s.indexOf(x)<0)throw new Error("Добавь OAuth scope в appsscript.json: "+x);});
  if(s.indexOf("https://www.googleapis.com/auth/drive")<0)throw new Error("DriveApp.createFile требует OAuth scope https://www.googleapis.com/auth/drive. Добавь его в appsscript.json.");
  if(s.indexOf("https://www.googleapis.com/auth/spreadsheets")<0&&s.indexOf("https://www.googleapis.com/auth/spreadsheets.currentonly")<0)throw new Error("Добавь OAuth scope https://www.googleapis.com/auth/spreadsheets.currentonly (или spreadsheets) для доступа к связанной таблице.");
  var seen={};files.forEach(function(f){var k=String(f.type)+":"+di3GitHubBootstrapName_(f.name).toLowerCase();if(seen[k])throw new Error("Дублирующийся файл проекта: "+f.name);seen[k]=true;});
}
function di3GitHubBootstrapCleanBase_(files){
  if(!Array.isArray(files))throw new Error("Clean Bootstrap: Apps Script API не вернул массив файлов.");
  var manifests=files.filter(function(f){return f&&f.type==="JSON"&&di3GitHubBootstrapName_(f.name)==="appsscript";});
  if(manifests.length!==1)throw new Error("Clean Bootstrap требует ровно один appsscript.json; очистка отменена.");
  var launchers=files.filter(function(f){return f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)===DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME;});
  if(launchers.length!==1)throw new Error("Clean Bootstrap требует ровно один временный файл 00_DI3_GitHubBootstrap.gs; очистка отменена.");
  var kept=files.filter(function(f){
    return !(f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)!==DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME);
  });
  var removed=files.length-kept.length;
  if(kept.some(function(f){return f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)!==DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME;})){
    throw new Error("Clean Bootstrap не смог удалить все старые SERVER_JS файлы; запись отменена.");
  }
  return {files:kept,removed:removed};
}

function di3GitHubBootstrapAskMenuOverwrite_(ui,current,modules){
  var menuModule=null;
  for(var i=0;i<modules.length;i++){if(di3GitHubBootstrapName_(modules[i].name)==="22_DI3_MenuAndFilterUtils"){menuModule=modules[i];break;}}
  if(!menuModule)throw new Error("В GitHub source manifest отсутствует модуль меню 22_DI3_MenuAndFilterUtils.gs.");
  var existing=[];
  for(var j=0;j<current.length;j++){var f=current[j];if(f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)==="22_DI3_MenuAndFilterUtils")existing.push(f);}
  if(existing.length>1)throw new Error("В Apps Script найдено несколько файлов 22_DI3_MenuAndFilterUtils.gs.");
  if(!existing.length||String(existing[0].source||"")===String(menuModule.source||"")){
    return {prompted:false,overwrite:false,existing:Boolean(existing.length)};
  }
  var answer=ui.alert(
    "GitHub Bootstrap · существующее меню",
    "В проекте уже есть файл 22_DI3_MenuAndFilterUtils.gs, и он отличается от версии GitHub.\n\n"+
      "Перезаписать существующий файл меню версией из GitHub?\n\n"+
      "Да — заменить файл целиком. Текущие локальные изменения меню будут сохранены только в резервной копии.\n"+
      "Нет — отменить Bootstrap целиком. Меню и остальные файлы проекта останутся без изменений; установка не начнётся.",
    ui.ButtonSet.YES_NO
  );
  return {prompted:true,overwrite:answer===ui.Button.YES,existing:true};
}

function di3GitHubBootstrapBuild_(current,modules,options){
  options=options||{};
  var files=current.map(function(f){return {name:String(f.name||""),type:String(f.type||""),source:String(f.source||"")};}),added=0,changed=0,menuPreserved=false,menuOverwritten=false;
  var indexByName=Object.create(null);
  files.forEach(function(f,i){if(f.type==="SERVER_JS"){var k=di3GitHubBootstrapName_(f.name).toLowerCase();if(!indexByName[k])indexByName[k]=[];indexByName[k].push(i);}});
  modules.forEach(function(m){
    var name=di3GitHubBootstrapName_(m.name),indices=indexByName[name.toLowerCase()]||[],matches=indices.map(function(i){return files[i];});
    if(matches.length>1)throw new Error("Несколько SERVER_JS файлов с именем "+name);
    if(name==="00_DI3_AppConfig"&&matches.length){if(String(matches[0].source||"").indexOf("GITHUB_RELEASE")<0)throw new Error("Текущий AppConfig не содержит GITHUB_RELEASE. Автозамена запрещена, чтобы не потерять настройки.");return;}
    if(name==="22_DI3_MenuAndFilterUtils"&&matches.length){
      if(String(matches[0].source||"")!==String(m.source||"")){
        if(options.overwriteMenu){matches[0].source=m.source;changed++;menuOverwritten=true;}
        else{menuPreserved=true;}
      }
      return;
    }
    if(matches.length){if(String(matches[0].source||"")!==m.source){matches[0].source=m.source;changed++;}}
    else{files.push({name:name,type:"SERVER_JS",source:m.source});added++;}
  });
  var temp=files.filter(function(f){return f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)===DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME;});
  if(temp.length!==1)throw new Error("Создай файл с точным именем 00_DI3_GitHubBootstrap.gs.");
  return {files:files,added:added,changed:changed,menu_preserved:menuPreserved,menu_overwritten:menuOverwritten};
}
function di3GitHubBootstrapMenuDecisionRequiresCancel_(decision){return Boolean(decision&&decision.prompted&&!decision.overwrite);}
function di3GitHubBootstrapFinalize_(files){
  var matches=files.filter(function(f){return f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)===DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME;});
  if(matches.length!==1)throw new Error("Нужен ровно один временный файл 00_DI3_GitHubBootstrap.gs; итоговая запись отменена.");
  return files.filter(function(f){return !(f&&f.type==="SERVER_JS"&&di3GitHubBootstrapName_(f.name)===DI3_GITHUB_BOOTSTRAP_CONFIG.TEMP_FILE_NAME);});
}
function di3GitHubBootstrapName_(n){return String(n||"").replace(/\.gs$/i,"");}
function di3GitHubBootstrapFingerprint_(files){
  var normalized=files.map(function(f){return {name:String(f.name||""),type:String(f.type||""),source:String(f.source||"")};});
  normalized.sort(function(a,b){var x=a.type+":"+a.name,y=b.type+":"+b.name;return x<y?-1:x>y?1:0;});
  return di3GitHubBootstrapSha256_(JSON.stringify(normalized));
}
function di3GitHubBootstrapBackup_(scriptId,files,source){
  var saved=files.map(function(f){var s=String(f.source||"");return {name:f.name,type:f.type,source:s,size_bytes:Utilities.newBlob(s).getBytes().length,sha256:di3GitHubBootstrapSha256_(s)};});
  var body=JSON.stringify({format:"dots-inventory-bootstrap-source-backup/v1",status:"VERIFIED_PENDING_INSTALL",script_id:scriptId,created_at:new Date().toISOString(),source_branch:source.branch,source_commit:source.commit,file_count:saved.length,files:saved});
  if(Utilities.newBlob(body).getBytes().length>DI3_GITHUB_BOOTSTRAP_CONFIG.MAX_BACKUP_BYTES)throw new Error("Размер резервной копии превышает допустимый лимит.");
  var name=DI3_GITHUB_BOOTSTRAP_CONFIG.BACKUP_PREFIX+Utilities.formatDate(new Date(),"UTC","yyyyMMdd_HHmmss")+".json";
  var file=DriveApp.createFile(name,body,MimeType.PLAIN_TEXT);
  if(file.getBlob().getDataAsString()!==body)throw new Error("Drive backup не прошёл точную read-back проверку.");
  var hash=di3GitHubBootstrapSha256_(body);
  file.setDescription("Dots Inventory GitHub Bootstrap backup; SHA-256="+hash+"; Script ID="+scriptId);
  return {id:file.getId(),url:file.getUrl(),sha256:hash,file_count:saved.length};
}
function di3GitHubBootstrapWrite_(scriptId,oauth,files){
  var url="https://script.googleapis.com/v1/projects/"+encodeURIComponent(scriptId)+"/content";
  var r=UrlFetchApp.fetch(url,{method:"put",contentType:"application/json",headers:{Authorization:"Bearer "+oauth,Accept:"application/json"},payload:JSON.stringify({files:files}),muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw new Error("Apps Script API projects.updateContent вернул HTTP "+r.getResponseCode()+". Результат записи требует проверки.");
}
