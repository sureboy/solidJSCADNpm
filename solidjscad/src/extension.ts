// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
//import { startHttp,initHttp } from 'worker';
import {tmpdir} from 'os'; 
import path from 'path';
//import fs from 'fs';
const opt = {
	logDir:path.join(tmpdir(), 'solidjscad-storage'),
	//srcDir:process.cwd(),
	Port:3000,
};
// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "solidjscad" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('solidjscad.view', async () => {
		// The code you place here will be executed every time your command is executed
		// Display a message box to the user 
		vscode.window.showInformationMessage('Hello World from solidjscad!'); 
		const f_ = await vscode.workspace.findFiles('package.json',undefined,1) ;
		if (f_.length===0){
			return;
			//console.log(f_[0]);
		}
		const srcDir = vscode.workspace.getWorkspaceFolder(f_[0])!.uri.fsPath;
		const v = await vscode.workspace.fs.readFile(f_[0]) ;
		const index = JSON.parse(v.toString()).main||"./src/index.js";
		const uiDir = vscode.Uri.joinPath(context.extensionUri,"node_modules","worker","src","ui").fsPath;
		const workerDir = vscode.Uri.joinPath(context.extensionUri,"node_modules","worker","dist","worker.js").fsPath;
		console.log(workerDir);
		//console.log(index,srcDir,uiDir);
		const _opt = {
			...opt,srcDir,uiDir,workerDir,
			index 
		};
		const {startHttp,initHttp} = await import("worker");
		startHttp( _opt,(app)=>{
			initHttp(_opt,app);
		}); 
		 
		/*
		const srcDir =  "";
		const packageJsonPath = path.join(srcDir,'./package.json');
		console.log(opt,packageJsonPath);
		try{
			const _f = fs.statSync(packageJsonPath);
		}catch(e){
			console.error(e);
			return;
		} 
		*/
	});

	context.subscriptions.push(disposable);
}

// This method is called when your extension is deactivated
export function deactivate() {}
