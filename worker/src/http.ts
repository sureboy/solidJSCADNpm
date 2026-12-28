import express from 'express';
import {type baseConfig,defaultConfig} from './lib/utils/baseConfig.ts'
import { 
    fileURLToPath,
    pathToFileURL 
} from 'url';
import   path from 'node:path';
import { build } from 'esbuild';
import { appendFile, mkdir } from "node:fs/promises";
import os from 'os';
import { createHash } from 'crypto';
import type { AddressInfo } from 'node:net';
//import type { Response as ExpressResponse } from 'express';
import cors from 'cors';
import ip from 'ip'
//import qrcode from 'qrcode'
import fs from 'fs';
const TMP_CACHE_DIR = path.join(os.tmpdir(), 'esm-modules-cache');
fs.mkdirSync(TMP_CACHE_DIR, { recursive: true });
/** 解析包的入口文件：exports -> module -> main -> index.js */
function resolveEntry(pkgRoot: string, pkg: any): string {
    const pick = (exp: any): string | undefined =>
        typeof exp === 'string' ? exp :
        exp?.['.'] && (
            (typeof exp['.'] === 'string' ? exp['.'] :
             exp['.'].import ?? exp['.'].browser ?? exp['.'].default ?? exp['.'].require)
        );
    const fromExports = pick(pkg.exports);
    if (fromExports) return path.resolve(pkgRoot, fromExports);
    if (pkg.module) return path.resolve(pkgRoot, pkg.module);
    if (pkg.main)   return path.resolve(pkgRoot, pkg.main);
    return path.resolve(pkgRoot, 'index.js');
}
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
        //}else{
            //esbuild 转 esm 
        }
        /*
        if (packageConfig.unpkg){
            const rel = ['node_modules', ...pkgPath , packageConfig.unpkg].join('/');
            return res.redirect(302, `/src/${rel}`);
        }*/
        return res.status(500).json({
            error: 'package type not module',
            package: pkgPath,
                //message: err?.message,
        });
        const entry = resolveEntry(p, packageConfig);

        // 缓存 key：包路径 + 版本 + 入口，版本不变则复用
        const cacheKey = createHash('sha256')
            .update(`${p}|${packageConfig.version ?? ''}|${entry}`)
            .digest('hex')
            .slice(0, 20);
        const outFile = path.join(TMP_CACHE_DIR,...pkgPath, `${cacheKey}.js`);

        try {
            if (!fs.existsSync(outFile)) {
                // 写临时文件名再 rename，避免并发请求同时写同一文件
                const tmpOut = `${outFile}.${process.pid}.${Date.now()}.tmp`;
                await build({
                    entryPoints: [entry],
                    bundle: true,                  // 关键：把所有依赖打进来
                    format: 'esm',
                    platform: 'browser',
                    target: ['es2020'],
                    outfile: tmpOut,
                    define: {
                        'process.env.NODE_ENV': '"production"',
                    },
                    // 浏览器用不到的包可以走空模块，避免 Node 内置模块报错
                    // 若包确实需要 node:fs 等，应返回错误而不是静默失败
                    logLevel: 'silent',
                });
                fs.renameSync(tmpOut, outFile);
            }

            res.type('application/javascript');
            res.set('Cache-Control', 'public, max-age=3600');
            return res.sendFile(outFile);
        } catch (err: any) {
            console.error(`[esbuild] 转换 ${pkgPath} 失败:`, err?.message || err);
            return res.status(500).json({
                error: 'esbuild transform failed',
                package: pkgPath,
                message: err?.message,
            });
        }
    })
    if (config.uiDir){
        app.use(express.static(
            config.uiDir
            //path.join(path.dirname(fileURLToPath(import.meta.url)),"ui")  
        )); 
    }
    let currentPort =  opt.Port || 3000; ;
    const server = app.listen(currentPort, () => {
        opt.Port = (server.address() as AddressInfo).port
        const Ruri = `http://${ip.address()}:${opt.Port}/view.html`
        const lUri =`http://localhost:${opt.Port}/view.html`
        //const hashurl =(u:string)=> `${u}/view.html#${encodeURIComponent(URL.parse(config.index||"./src/index.js",u+"/src/")?.href||u)}`
        //qrcode.toString(Ruri, { type: 'terminal'  }, (err, string) => {
        //    console.log(string);
        //}); 
        console.log(`Server running at ${Ruri}\n${lUri}`);
    });
    server.on('error', (error) => {
        if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
            console.warn(`端口 ${currentPort} 被占用，尝试 ${currentPort + 1}...`);
            currentPort += 1;
            // 在同一个 server 实例上重新监听
            server.listen(currentPort);
        } else {
            // 其他错误，抛出或处理
            throw error;
        }
    });
}