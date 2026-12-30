'use strict';
// Windows frame scheduling regression in RSCode 1.151.0.3 (rokartur/rscode#1059).
// Creating a window wakes the application's shared frame worker. No timer runs after startup.
const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const affected = '82da3a6008760d042aa9ba2dda101b3d1e4ab4ce';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const same = (a,b) => typeof a === 'string' && path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

exports.activate = async context => {
  if (process.platform !== 'win32' || !Number.isSafeInteger(process.ppid) || process.ppid < 1) return;
  const product = JSON.parse(fs.readFileSync(path.join(vscode.env.appRoot, 'product.json'),'utf8'));
  if (product.applicationName !== 'rscode' || product.commit !== affected) return;
  const marker = context.asAbsolutePath('Refreshing RSCode.txt');
  const storage = context.globalStorageUri.fsPath;
  const state = path.join(storage,'startup.json');
  const pid = process.ppid;
  function read() {
    try { return JSON.parse(fs.readFileSync(state,'utf8')); } catch { return {}; }
  }
  const inHelper = () => same(vscode.window.activeTextEditor?.document.fileName,marker);
  const started = read();
  if (started.pid === pid || inHelper()) {
    // A user project or normal blank window may never be closed by this add-on.
    if (started.pid !== pid || !started.pending || Date.now()-started.at > 15000) return;
    if (!inHelper()) await pause(230);
    if (!inHelper() || vscode.workspace.workspaceFolders?.length || vscode.workspace.workspaceFile) return;
    const editor = vscode.window.activeTextEditor;
    const tabs = vscode.window.tabGroups.all.flatMap(group => group.tabs);
    if (editor.document.isDirty || tabs.length !== 1 || tabs[0].isDirty ||
        !same(tabs[0].input?.uri?.fsPath,marker) || vscode.workspace.textDocuments.some(d => d.isDirty)) return;
    if (read().at !== started.at) return;
    fs.writeFileSync(state,JSON.stringify({...started,pending:false}));
    console.log('[RSCode refresh] Closing the dedicated refresh window.');
    await vscode.commands.executeCommand('workbench.action.closeWindow');
    return;
  }
  fs.mkdirSync(storage,{recursive:true});
  // Claim the first launch before any async work, including simultaneous window restores.
  const ticket = {pid,at:Date.now(),pending:true};
  fs.writeFileSync(state,JSON.stringify(ticket));
  await pause(320);
  if (read().at !== ticket.at) return;
  console.log('[RSCode refresh] Starting one Windows repaint check.');
  await vscode.commands.executeCommand('vscode.openFolder',vscode.Uri.file(marker),
    {forceNewWindow:true,noRecentEntry:true});
};
