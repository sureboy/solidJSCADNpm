#!/usr/bin/env node
import { startHttp,initHttp} from '@solidjscad/http' 
//import { createRequire } from 'node:module';
//import {  type baseConfig} from '#lib/utils/baseConfig.ts'
import { distDir } from '@solidjscad/ui';
import path from 'path'; 
import {tmpdir} from 'os'; 
import fs from 'fs';
import {fileURLToPath} from 'url'
import ip from 'ip'
//const UIEntry = fileURLToPath(import.meta.resolve('@solidjscad/ui'));
const WorkerEntry = fileURLToPath(import.meta.resolve('@solidjscad/worker'));
//const require = createRequire(import.meta.url); 
//import {initHttp} from '../src/server.ts' 
const Config = {
  workerDir: WorkerEntry,
  uiDir:distDir,
  logDir:path.join(tmpdir(), 'solidjscad-storage'),
  srcDir:process.cwd(),
  Port:3000,
  index:  JSON.parse(fs.readFileSync('./package.json','utf-8')).main||"./src/index.js"
} 
//console.log(Config)
startHttp(Config,(app)=>{
  initHttp(Config,app) 
},).then(opt=>{
  console.log(`http://${ip.address()}:${opt.Port}\n\rhttp://localhost:${opt.Port}`)
}) 