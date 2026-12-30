const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const code=fs.readFileSync(path.join(__dirname,"window-refresh","extension.js"),"utf8");
const note=path.join(__dirname,"window-refresh","Refreshing RSCode.txt");
const settings={asAbsolutePath:()=>note,globalStorageUri:{fsPath:__dirname}};
const now=Date.now();
async function test(label,changes,expected) {
 const opts={pid:12345,at:now,pending:true,...changes};
 const file=opts.other?path.join(__dirname,"not-the-helper.txt"):note;
 const doc={fileName:file,isDirty:!!opts.edited};
 const tab={input:{uri:{fsPath:file}},isDirty:!!opts.edited};
 const called=[];
 const fake={
 env:{appRoot:__dirname},Uri:{file:s=>s},window:{activeTextEditor:{document:doc},tabGroups:{all:[{tabs:opts.two?[tab,tab]:[tab]}]}},
 workspace:{workspaceFolders:opts.project?[{}]:[],workspaceFile:opts.workspace||null,textDocuments:[doc,{isDirty:!!opts.dirty}]},
 commands:{executeCommand(...args){called.push(args[0]);if(args[0]==="vscode.openFolder"){assert.equal(args[1],note);assert.equal(args[2].forceNewWindow,true);assert.equal(args[2].noRecentEntry,true)}}}};
 let record={pid:opts.pid,at:opts.at,pending:opts.pending};
 const io={mkdirSync(){},writeFileSync(p,x){record=JSON.parse(x)},readFileSync(p){return JSON.stringify(p.endsWith("product.json")?{applicationName:"rscode",commit:opts.upgrade?"other":"82da3a6008760d042aa9ba2dda101b3d1e4ab4ce"}:record)}};
 const ext={};
 new Function("exports","require","process","setTimeout",code)(ext,k=>k==="vscode"?fake:k==="node:fs"?io:require(k),{platform:opts.os||"win32",ppid:12345},fn=>fn());
 await ext.activate(settings);
 assert.deepEqual(called,expected?[expected]:[]);
 console.log("PASS",label);
}
(async()=>{
 await test("new instance",{pid:1,other:true},"vscode.openFolder");
 await test("helper alone",{},"workbench.action.closeWindow");
 for(const [label,o] of Object.entries({anotherFile:{other:true},anotherTab:{two:true},folder:{project:true},workspace:{workspace:{}},edited:{edited:true},dirtyBuffer:{dirty:true},expired:{at:now-22000},wrongInstance:{pid:7},alreadyHandled:{pending:false},linux:{os:"linux"},updatedBuild:{upgrade:true},secondWindow:{other:true,pending:false}}))await test(label,o);
})().catch(err=>{console.error(err);process.exitCode=1});

