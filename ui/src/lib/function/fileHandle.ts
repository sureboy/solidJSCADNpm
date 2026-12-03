import type {EntryInfo,ListDirectoryOptions,WriteStream,RemoteStorageOptions} from "worker/src/lib/storage-adapter/types.ts"
import {createStorage} from 'worker/src/lib/storage-adapter/factory.ts' 
//import {diffUpdate,updateDoc,initDocEasy} from '$lib/utils/yjs' 
//import { getWorker } from "$lib/worker/globalWorker"
export const newPackageCode:string = `/*
import modeling from '@jscad/modeling';
import  manifold from 'manifold-3d';

export const manifold_main= async (opt)=>{   
  const Manifold = await  manifold()
  Manifold.setup()
  const option = Object.assign({size:2},opt);   
  const box = Manifold.Manifold.cube(option.size,true);    
  const sphere = Manifold.Manifold.sphere(1.2, 48);     
  const sphereTranslated = sphere.translate([0.8, 0.8, 0.8]); 
  const result = box.subtract(sphereTranslated);
  const meshData = result.getMesh();
  const vertices= meshData.vertProperties;
  const indices = meshData.triVerts;   
  box.delete();
  sphere.delete();
  sphereTranslated.delete();
  result.delete();
  return [{vertices,indices},option]
}
export const main=(opt)=>{
  const option = Object.assign({size:10},opt)
  return [modeling.primitives.cube(option),option]
}
*/`
type myFileHandleType = {
    write:(data:{db:string|ArrayBuffer,origin?:string} )=>Promise<void>,
    writeAndBroad?:(data:{db:string|ArrayBuffer,origin?:string} )=>Promise<void>,
    read:()=>Promise<string>,
    del:()=>Promise<void>,
    createWriteStream(): Promise<WriteStream>
    //list:()=>Promise<string[]>
}
//export type EntryInfo = EntryInfo
export type DirHandleType = {
    getFileHandle:(name:string)=>myFileHandleType,
    name:string,
    //root:StorageAdapter,
    files:()=>Promise<EntryInfo[]>

}
export type DirInfoType = {
    //create?:boolean,
    create?:ListDirectoryOptions,
    remote? :RemoteStorageOptions;
    path:string,
    //channeldb?:BroadcastChannel,
    DirHandle?:DirHandleType,
    //key?:string
    //workerHandle?:(data:any,send?:(data:any)=>void)=>any
    //islocal?:boolean
    //Preview?:(data:any)=>any,
    //RunWorker?:(name:string)=>void
}

export const getDirHandle =(name:string,opt?:{create?:ListDirectoryOptions,remote? :RemoteStorageOptions;})=>{
  const root = createStorage({remote:opt?.remote}) 
  const getFileHandle = (file:string ) => {
    const p = opt?.remote?new URL(file,name).href:`${name}/${file}`  
    console.log(p)
    return { 
        createWriteStream:()=>{
            return root.createWriteStream(p)
        },
        write:async function (data:{db:string,origin?:string} ){ 
            await  root.writeFile(p,data.db) 
        },
        read:async function (){ 
            return await root.readFile(p,'utf8') as string 
        },
        del:function(){
            return root.deleteFile(p)
        }
    } as myFileHandleType
  }
  return {files:()=>root.listFilesInDirectory(name,opt?.create),name,getFileHandle,create:opt?.create} as DirHandleType
}
 
export const createDirInfo = (path:string )=>{
    const f:DirInfoType = {path}
    //let create=undefined
    if (path.startsWith("http")){
        f.remote={baseUrl:path}
    }
    initFileHandle(f)
    return f
}
 
export const initFileHandle = (FileInfo:DirInfoType) =>{ 
    
    if (!FileInfo.path)return; 
    if (FileInfo.DirHandle && FileInfo.DirHandle.name === FileInfo.path){
        return
    }

    //FileInfo.key =  Date.now().toString(32).slice(4);
    FileInfo.DirHandle = getDirHandle(
        FileInfo.path,{create:FileInfo.create,remote:FileInfo.remote},) 
   
}