#!/usr/bin/env node
import {startWorker,postMessage,startHttp} from '../src/index.ts' 
import {  type baseConfig} from '#lib/utils/baseConfig.ts'
import {binaryReplacer} from '#lib/utils/workerLib.ts'; 
import { Readable } from "node:stream";
//import type { Response as ExpressResponse } from 'express';
import path from 'path';
import {maxMtimeRecursive} from '#lib/utils/walkFile.ts'
import fs from 'fs';
import  { pipeline }  from "stream/promises" ;
import {tmpdir} from 'os'; 
//import { fileURLToPath,pathToFileURL } from 'url';
//import { join,resolve } from 'path';
import { 
  //fileURLToPath,
  pathToFileURL 
} from 'url';
import { Worker } from 'worker_threads';
//import { rejects } from 'node:assert';
//import * as path from 'path'; 
//import { worker } from 'node:cluster';

const Config:baseConfig = {
  logDir:path.join(tmpdir(), 'solidjscad-storage'),
  srcDir:process.cwd(),
  Port:3000,
  index:  JSON.parse(fs.readFileSync('./package.json','utf-8')).main||"./src/index.js"
} 

//const args = process.argv

const tmp = new Map<string,ArrayBuffer>()
const tmpJson = new Map<string,string[]>()

let indexFile =""
//let tmpMain = "main"
let lastTime:Number = 0
function* chunks(buf: Buffer, size = 64 * 1024) {
  for (let i = 0; i < buf.length; i += size) {
    yield buf.subarray(i, i + size);
  }
}
const reloadWorker =async ()=>{
  postMessage({shutdown:true})
  let w = startWorker(Config) 
  //w.on("message",)
  return new Promise<{w:Worker,init:any}>((resolve,rejects)=>{
    const setInit = (v:any)=>{
      if (v.list){ 
        //Object.assign(tmpInit,v)
        w.removeListener("message",setInit) 
        resolve({w,init:v})
      }
    }
    w.addListener("message",setInit)
    const target = path.resolve(Config.srcDir  ,"package.json");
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
      indexFile =  path.join(Config.srcDir,name)
      w.postMessage({ 
        name:pathToFileURL(indexFile).href, 
      }) 
    })
  })
  //return w
}
let worker:Worker|undefined= undefined// reloadWorker()
//console.log(Config)
let tmpInit:{option?:any,list?:any} = {}
startHttp(Config,(app)=>{
  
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
    
    const time = await maxMtimeRecursive(Config.srcDir)
    if (lastTime !==time){ 
      tmpJson.clear()
      tmp.clear() 
      lastTime = time 
      const {w,init} = await reloadWorker()  
      Object.assign(tmpInit,init)
      worker = w  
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
      //console.log(msg)
      if (msg.tag){
        
        //tmp.set(`${REL+currMainFunctionName}${msg.index}`,msg)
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
        //tmp.set(REL+msg.main,jsonDB)
        res.write(`data: ${jsonDB}\n\n`)
      }else{
        const jsonDB = JSON.stringify(msg)
        tmpMsg.push(jsonDB)
        res.write(`data: ${jsonDB}\n\n`)
      } 
      //res.write(`data: ${JSON.stringify(e)}\n\n`);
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
  app.get("/run/:tag",async (req,res)=>{
    let { tag } = req.params;
    const { opt,reload } = req.query;  

    let option = undefined
    if (opt){
      option = JSON.parse(decodeURIComponent(opt as string))
      //console.log("opt get",opt)
    }
    //console.log(reload)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    try {  
      const packageConfig = JSON.parse(fs.readFileSync('./package.json','utf-8'));
      const REL =packageConfig.main || './index.js';
      const time = await maxMtimeRecursive(Config.srcDir)
      //console.log(time,"->")
      const title = REL+tag
      //console.log(title,lastTime)
      let tmpMsg:string[] =[]
      if (lastTime ===time && (!opt && !reload) ){
        tmpMsg = tmpJson.get(title) ||[]
        if ( tmpMsg.length>0 ){
          for(let m of tmpMsg ){
            res.write(`data: ${m}\n\n`)
          } 
          res.end()
          return;
        }
      }else{
        
        tmpJson.clear()
        tmp.clear()
        if (lastTime !== time){
          lastTime = time
          reloadWorker() 
        }        
      } 
      if (tmpMsg.length===0)
        tmpJson.set(title,tmpMsg)
      const handMsg = (msg:any)=>{
        //console.log(msg)
        if (msg.index){
          //tmp.set(`${REL+currMainFunctionName}${msg.index}`,msg)
          const jsonDB = JSON.stringify(
            msg,(k:string,v:any)=>{
            const val = binaryReplacer(v)
            try{
              if (val.__type){
                const tmpName = encodeURIComponent(`${REL+msg.tag}${msg.index}${k}`)
                tmp.set(tmpName,val.data)
                return {__type:val.__type,url:"/tmp/"+tmpName}
              }
            }catch(e){
              //console.error(e)
            } 
            return val 
          })
          tmpMsg.push(jsonDB)
          //tmp.set(REL+msg.main,jsonDB)
          res.write(`data: ${jsonDB}\n\n`)
        }else{
          const jsonDB = JSON.stringify(msg)
          tmpMsg.push(jsonDB)
          res.write(`data: ${jsonDB}\n\n`)
        } 
        if (msg.end){
          worker?.removeListener("message",handMsg)
          res.end()
        } 
      } 
      postMessage({name:REL,tag,option,reload})
      worker?.addListener("message",handMsg) 
    } catch (err:any) {
      console.error(err)
      res.status(500).json({ ok: false, error: err.message });
    }
  })
},) 