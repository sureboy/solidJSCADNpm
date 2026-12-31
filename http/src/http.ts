import express from 'express';
import {type baseConfig,defaultConfig} from './lib/utils/baseConfig.ts'
 
import   path from 'node:path';
//import { build } from 'esbuild';
import { appendFile, mkdir } from "node:fs/promises";
import os from 'os';
//import { createHash } from 'crypto';
import type { AddressInfo } from 'node:net';
//import type { Response as ExpressResponse } from 'express';
import cors from 'cors';
//import ip from 'ip'
//import qrcode from 'qrcode'
import fs from 'fs';
const TMP_CACHE_DIR = path.join(os.tmpdir(), 'esm-modules-cache');
fs.mkdirSync(TMP_CACHE_DIR, { recursive: true }); 
async function writeErrLog(opt:baseConfig,entry: string) {
  const day = new Date().toISOString()//.replaceAll(".","-");          // 2024-01-31
  const logdir = opt.logDir??process.cwd()
  const file = path.join(logdir, `${day}.log`);
  await mkdir(logdir, { recursive: true });
  await appendFile(file, entry, "utf8");
  return path.basename(file)
}

export const startHttp =async (opt:baseConfig,getApp:(app: express.Express)=>void )=>{ 
    //console.log("solidjscad",t)
    return new Promise<baseConfig>((resolve,reject)=>{ 
        const config = Object.assign({},defaultConfig,opt)
        const app = express();
        app.use(cors());
        app.use(express.json())
        //const LOG_DIR = join(process.cwd(), "logs");
        //const PORT = opt.Port || 3000; 
        getApp(app) 
        app.use(express.text({ type: "text/plain" })); 
        app.post("/err",async (req,res)=>{
            const text: string = typeof req.body === "string" ? req.body : "";
            //console.log("err log:",req.body)
            //text.split(/\r?\n/).filter(Boolean).forEach((line) => console.log(line));
            res.json({ ok: true });
            writeErrLog(opt,text).then(f=>{
                console.error("error log ->",`http://localhost:${opt.Port}/log/${f}`)
            })
        })
        app.post('/src/*path',(req,res)=>{
            //console.log(req.params.path,req.body)
            const f = path.join(config.srcDir,...req.params.path)
            fs.writeFile(f,req.body,err=>{ 
                if (!err){
                    console.error(err)
                }
            })
            res.json({ ok: true });
        })
        app.use('/src',express.static(config.srcDir ))
        if (config.logDir){
            app.use('/log',express.static(config.logDir))
        }
        app.get('/modules/*path',async (req,res)=>{
            let  pkgPath  = req.params.path;
            const p = path.join(config.srcDir,"node_modules",...pkgPath )

            if (/\.(wasm|wasm\.map)$/i.test(pkgPath[pkgPath.length-1])) {
                return res.redirect(302, `/src/node_modules/${pkgPath.join("/")}`);
            }
            const packageConfig = JSON.parse(fs.readFileSync(path.join(p,"package.json"),'utf-8'))
            if (packageConfig.type === "module" && (packageConfig.main as string).endsWith('.js')){
                const mainRel = packageConfig.main.replace(/^\.\//, '');
                const rel = ['node_modules', ...pkgPath , mainRel].join('/');
                return res.redirect(302, `/src/${rel}`); 
            } 
            return res.status(500).json({
                error: 'package type not module',
                package: pkgPath,
                    //message: err?.message,
            });
            
        })
        if (config.uiDir){
            app.use(express.static(
                config.uiDir
                //path.join(path.dirname(fileURLToPath(import.meta.url)),"ui")  
            )); 
        }
        let currentPort =  opt.Port || 3000; 
        const server = app.listen(currentPort );
        server.on('listening', () => {
            opt.Port = (server.address() as AddressInfo).port 
            resolve(opt)
        });
        server.on('error', (error) => { 
            if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') { 
                currentPort += 1; 
                setTimeout(() => {

                server.close();
                server.listen(currentPort);
                }, 1000);
                //runListen(currentPort);
            } else { 
                throw error;
            } 
        }); 
    })
}