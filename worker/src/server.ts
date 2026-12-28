//import {startWorker,postMessage,startHttp} from './index.ts' 
import { Worker } from 'worker_threads';
import express from 'express';
import path from 'node:path';
import { fileURLToPath,pathToFileURL } from 'url';
import {type baseConfig,defaultConfig} from './lib/utils/baseConfig.ts'
import  { pipeline }  from "stream/promises" ;
import { Readable } from "node:stream";
import {maxMtimeRecursive} from './lib/utils/walkFile.ts'
//import {binaryReplacer} from './lib/utils/workerLib.ts'; 
//import fs from 'fs';

let worker:Worker|undefined = undefined
const tmp = new Map<string,ArrayBuffer>()
const tmpJson = new Map<string,string[]>()

let indexFile =""
let lastTime:Number = 0
let tmpInit:{option?:any,list?:any} = {}
function* chunks(buf: Buffer, size = 64 * 1024) {
  for (let i = 0; i < buf.length; i += size) {
    yield buf.subarray(i, i + size);
  }
} 

export function binaryReplacer( value: any): any|{
  __type:string,data:ArrayBuffer|ArrayBufferLike} {
  // 检测 ArrayBuffer
  if (value instanceof ArrayBuffer) {
    return {
      __type: 'ArrayBuffer',
      data:value
      //data: Array.from(new Uint8Array(value)), // 或转为 base64
    };
  }

  // 检测各种 TypedArray（Uint8Array, Int32Array, Float64Array 等）
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    const typedArray = value as any;
    return {
      __type: typedArray.constructor.name, // 获取准确的类型名称，如 "Uint8Array"
      //data: Array.from(typedArray),
      data:value.buffer// as ArrayBuffer
    };
  }

  // 检测 Buffer（Node.js 环境）
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return {
      __type: 'Buffer',
      data:value.buffer// as ArrayBuffer
      //data: value.toString('base64'),
    };
  }

  return value;
}
export const startWorker = (opt:baseConfig)=>{ 
  //startHttp()
  //const __dirname = path.dirname(fileURLToPath(import.meta.url));
  //console.log(__dirname)
  //const workerPath = path.join(__dirname, 'worker.ts');
  console.log("start worker",opt)
  try{
    worker = new Worker(opt.workerDir||"./worker.ts") 
    new Promise<void>((resolve, reject) => {
        worker?.once('exit', (code:any) => {
        //console.log("exit")
        console.log("worker",code)
        if (code === 0) resolve();
        else reject(new Error(`worker exited with code ${code}`));
        });
        worker?.once('error',(err) =>{
            console.error(err)
            reject(err)
        });   // 别漏了 error，否则错误会挂住
    });  
    return worker
  }catch(err){

    console.error(err)
    throw err;
  }

}
export const postMessage = (msg:any)=>{
  worker?.postMessage(msg)
}
export const initHttp =   (Opt:baseConfig,app: express.Express)=>{
    app.get("/tmp/:token",async (req,res)=>{
        //console.log(req)
        const { token  } = req.params;
        
        const entry = tmp.get(encodeURIComponent(token))
        if (!entry) {
            return res.status(404).end(); // 不存在或已过期，统一 404
        } 
        const baseHeaders = {
            "Content-Type":   "application/octet-stream",
            "Content-Disposition": `attachment; filename="${encodeURIComponent(token)}"`,
            "Cache-Control": "no-store, must-revalidate",
            "Accept-Ranges": "bytes",
        };
        const isHead = req.method === "HEAD";
        const range = req.headers.range; 
        //console.log(token,req.path,entry.byteLength,isHead,range)
        if (!range) {
            res.writeHead(200, { ...baseHeaders, "Content-Length":  entry.byteLength });
            if (isHead) return res.end(); 
            try { 
            await pipeline(Readable.from(chunks(Buffer.from(entry))), res); 
            } catch (err: any) {
            console.log(err)
            if (err?.code === "ERR_STREAM_PREMATURE_CLOSE") return;
            if (!res.headersSent) {
                try { res.status(500).end(); } catch {}
            } else {
                res.destroy();
            }
            }
            return;
        }    
    })  
    app.post("/init",async (req,res)=>{ 
        const time = await maxMtimeRecursive(Opt.srcDir)
        if (lastTime !==time){ 
            tmpJson.clear()
            tmp.clear() 
            lastTime = time 
            const workerOpt = await reloadWorker(Opt)  
            if (workerOpt){
                const {init,w} = workerOpt
                Object.assign(tmpInit,init)
                worker = w   
            }
        }
        const option = req.body
        if (option){
            worker?.postMessage({option})
            tmpInit.option = Object.assign(tmpInit.option||{},option)
        }
        res.json(tmpInit)
    })
    app.get("/start/*tag",async (req,res)=>{
        const  tag  = req.params.tag;
        const { option } = req.query;
        let tmpMsg:string[] =[]
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        //res.write(`data: ${JSON.stringify(tmpInit)}\n\n`)
        const key = Date.now().toString(32).slice(4);
        const handleMsg =(msg:any)=>{ 
            if (msg.tag){ 
                const jsonDB = JSON.stringify(
                    msg,(k:string,v:any)=>{
                    const val = binaryReplacer(v)
                    try{
                    if (val.__type){
                        const tmpName = encodeURIComponent(`${indexFile+msg.tag}${msg.index}${k}`)
                        tmp.set(tmpName,val.data)
                        return {__type:val.__type,url:"/tmp/"+tmpName}
                    }
                    }catch(e){
                    //console.error(e)
                    } 
                    return val 
                })
                tmpMsg.push(jsonDB) 
                res.write(`data: ${jsonDB}\n\n`)
            }else{
                const jsonDB = JSON.stringify(msg)
                tmpMsg.push(jsonDB)
                res.write(`data: ${jsonDB}\n\n`)
            }  
            if (msg.end ){ 
                worker?.removeListener("message",handleMsg)
                res.end()
            }
        }
        worker?.addListener("message",handleMsg)
        worker?.postMessage({tag,key,option:(option?JSON.parse(decodeURIComponent(option as string)):{})})
        res.on("close",()=>{
            //console.log("close")
            worker?.removeListener("message",handleMsg)
        })
        res.on("error",(err)=>{
            console.error(err)
            worker?.removeListener("message",handleMsg)
        })
    })
   
}
export const reloadWorker = async (opt:baseConfig)=>{
  postMessage({shutdown:true})
  let w = startWorker(opt) 
  if (!w)return  
  //w.on("message",)
  return new Promise<{w:Worker,init:any}>((resolve,rejects)=>{
    const setInit = (v:any)=>{
      if (v.list){ 
        //Object.assign(tmpInit,v)
        w?.removeListener("message",setInit) 
        resolve({w,init:v})
      }
    }
    w.addListener("message",setInit)
    const target = path.resolve(opt.srcDir  ,"package.json");
    const packageJson = pathToFileURL(target).href
    import(packageJson, {
      with: { type: "json" }
    }).then(({default:packageJson})=>{
      let name = packageJson.main as string;
      if (name.startsWith("/")){
        name = "."+name
      }

      if (name.startsWith("/")){
        name = "."+name
      }
      indexFile =  path.join(opt.srcDir,name)
      w.postMessage({ 
        name:pathToFileURL(indexFile).href, 
      }) 
    })
  })
  //return w
}