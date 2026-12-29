#!/usr/bin/env node
import { startHttp} from '../src/http.ts' 
//import {  type baseConfig} from '#lib/utils/baseConfig.ts'
 
import path from 'path'; 
import {tmpdir} from 'os'; 
import fs from 'fs';
import {fileURLToPath} from 'url'

import {initHttp} from '../src/server.ts' 
const Config = {
  workerDir: path.join(path.dirname(fileURLToPath(import.meta.url)),"../dist/worker/worker.js"),
  uiDir:path.join(path.dirname(fileURLToPath(import.meta.url)),"../ui"),
  logDir:path.join(tmpdir(), 'solidjscad-storage'),
  srcDir:process.cwd(),
  Port:3000,
  index:  JSON.parse(fs.readFileSync('./package.json','utf-8')).main||"./src/index.js"
} 
console.log(Config)
startHttp(Config,(app)=>{
  initHttp(Config,app) 
},) 