import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { dirname, join } from 'node:path';
import {type baseConfig,defaultConfig} from '#lib/utils/baseConfig.ts'
export { startHttp } from './http.ts';
import path from 'path';  
import { pathToFileURL } from 'url';
//const workerPath = import.meta.resolve('./worker.ts');
//const worker = new Worker(pathToFileURL(workerPath));
let worker:Worker|undefined = undefined

export const startWorker = (opt?:baseConfig)=>{ 
  //startHttp()
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const workerPath = join(__dirname, 'worker.ts');
  worker = new Worker(workerPath) 
  new Promise<void>((resolve, reject) => {
    worker?.once('exit', (code:any) => {
      //console.log("exit")
      if (code === 0) resolve();
      else reject(new Error(`worker exited with code ${code}`));
    });
    worker?.once('error', reject);   // 别漏了 error，否则错误会挂住
  }); 

  //worker.on('message',(val)=>{
  //  console.log(val)
  //})
  const _opt = Object.assign({},defaultConfig,opt)
  const target = path.resolve(_opt.srcDir  ,"package.json");
  const packageJson = pathToFileURL(target).href
  import(packageJson, {
    with: { type: "json" }
  }).then(({default:packageJson})=>{
    console.log(packageJson)
    let name = packageJson.main as string;
    if (name.startsWith("/")){
      name = "."+name
    }
     let includeImport:{[k:string]:string}={}
    if (packageJson.dependencies){
      for (let n of Object.keys(packageJson.dependencies)){
        includeImport[n] =  new URL( "/modules/"+n , "http://localhost:3000").toString()
      }
    }
    const indexFile =  join(_opt.srcDir,name)
    //    const target = path.resolve(defaultConfig.srcDir  , event.name);
    //    let fileName = pathToFileURL(target).href 
    worker?.postMessage({
      //includeImport,
      StorageOptions:{baseDir:path.dirname(indexFile)},
      name:pathToFileURL(indexFile).href,
      tag:["main"]
    })
  })
  

  //worker.postMessage({baseConfig:Object.assign({},defaultConfig,opt)})
  return worker
}
export const postMessage = (msg:any)=>{
  worker?.postMessage(msg)
}