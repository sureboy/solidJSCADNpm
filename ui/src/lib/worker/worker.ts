import {
  //clearCurrent,
  handleCurrentMsg,
  getCurrent,
  objUrlMap,
  type messageObj
} from 'worker/src/lib/function/ImportParser'
import {getCsgObjArray} from 'worker/src/lib/function/csgChange' 
import {createStorage} from 'worker/src/lib/storage-adapter/factory'
import { StorageAdapter } from 'worker/src/lib/storage-adapter/adapter.ts';
//import tsBlankSpace from "ts-blank-space"; 
import {parseError} from 'worker/src/lib/utils/parseError';
import {postMain,onMainMessage,getTransferableList} from 'worker/src/lib/utils/workerLib.ts';  
//import {type DirInfoType,type DirHandleType,createDirInfo} from "#lib/function/fileHandle.ts"
import { pickPostMessageSafe } from 'worker/src/lib/function/pickPostMessageSafe.ts';
//const includeImport:{[key:string]:string} = {}
const defaultOption:{
  oldTag:string[],
  list:string[],
  option:{[key:string]:any},
  index?:string,
  mod:{[key:string]:any}} = { 
  list:[],
  option:{}, 
  mod:{}, 
  oldTag:[]
}
const updateCode =async (msg:messageObj)=>{
  if (!msg)return 
  handleCurrentMsg(msg,postMsg)
  if (defaultOption.index){
    await start(defaultOption.index)
    for (let tag of defaultOption.oldTag ){ 
     
      await runFunction(tag) 
      //defaultOption.oldTag.push(tag)
    }
    postMain({end:defaultOption.oldTag})
  }
  global.DirInfo?.writeFile(msg.name,msg.db)
}
//let DirInfo:StorageAdapter|undefined = undefined
const global:{
  baseUrl?:string
  option:{[k:string]:any},
  DirInfo?:StorageAdapter,
  channeldb?:BroadcastChannel,
  includeImport?:{[key:string]:string}
  //DirHandle?:DirInfoType
} = {
  channeldb:(()=>{const channel = new BroadcastChannel( "edit" )
    
    channel.addEventListener("message",(e:MessageEvent<{
      type:string,
      msg:messageObj
    }>)=>{ 
      const postMsg = (db:any)=>{
        channel.postMessage(Object.assign(e.data,db))
      }
      switch (e.data.type){
        case "update": 
          updateCode(e.data.msg);
          return;
        case "read": 
          getCurrent(e.data.msg?.name).then(c=>{
            //e.data.msg!.db =c.db
            //channel.postMessage(e.data)
            postMsg({msg:{name:e.data.msg.name,db:c.db}})
          })
          return
        case "init":
          if (!defaultOption.index)return
          const db:string[] = []
          for (let name of objUrlMap.values()){
            db.push(name)
          } 
          postMsg({msg:{
              db,
              name:defaultOption.index
            }})
          
       
          return 
      }
     
    })
    return channel
  })(),
  option:{},
  /*
  includeImport:(()=>{
    const include_import={}
    fetch("/lib/include_import.json").then(r=>{
      if (r.ok){
        r.json().then(db=>{
          Object.assign(include_import,db)
        })
      }
    })
    return include_import
  })()*/
} 
const postMsg =async (e:any)=>{ 
  if (!e.path){  
    return
  } 
  const ispath = (e.path as string).startsWith('./')
  if (ispath){
    try{   
      const db = await global.DirInfo?.readFile(e.path ,"utf8")  
      handleCurrentMsg({ db,name:e.path },postMsg)   
      return
    }catch(err){   
      console.error(err)
    } 
  }
  
  const p = global.includeImport?.[e.path]  
  if (p){
    handleCurrentMsg({name:e.path})!.getUri = async ()=>new URL(
      p ,
      new URL(import.meta.url).origin).toString();  
    return;
  }
 
  if (!ispath){

    let rootUri= new URL(import.meta.url).origin
 
    handleCurrentMsg({name:e.path})!.getUri = async ()=>{
      return new URL(
      "/modules/"+e.path ,
      rootUri).toString();
    } 
    return
  } 
  handleCurrentMsg({name:e.path})!.getUri = async ()=>{
    const uri= new URL(
    e.path ,
    global.baseUrl).toString();  
    return uri
  }
}
const errHandle =async (e:Error)=>{
  const err =await parseError(e  ,async (frame)=>{
      if (!frame.fileName){
        return
      } 
      const name =objUrlMap.get(frame.fileName) 
      if (name){ 
        const source = frame.source?.replace(frame.fileName,name)
        const c = await getCurrent(name)  
        Object.assign(frame,{name,source,fileText:c.db})
      }
    })
  self.postMessage({err})
  //fetch("/err",{method:"POST",body:err})
  console.error(e)
}
const runFunction =async (tag:string)=>{
  try{ 
    let db = defaultOption.mod[ tag ](defaultOption.option)
    if (db.then){
      db = await db
    }
    //let index = 0
    //console.log(db)
    await getCsgObjArray(db,async (msg: any)=>{ 
      //if (!msg){
      //  return
      //}; 
      //msg = pickPostMessageSafe(msg)
      let transfer:Transferable[] = [] 
      getTransferableList(msg,transfer)
      //msg.tag = tag
      postMain(msg,transfer) 
    })
  }catch(e){

    errHandle(e as Error)
    //console.error(e)
  }
}
const start = async(name:string)=>{ 
    const cur =await getCurrent(name,postMsg)
    const fileName = await cur.getUri()  
    try{
      const mod = await import(/* @vite-ignore */fileName );  
      defaultOption.mod = mod
      defaultOption.list  =[]// new Set<string>() 
      const fnlist = Object.keys(mod)
      //let opt:{[k:string]:any}={}
      fnlist.forEach(l=>{
        if (l==="default"){
          Object.assign(defaultOption.option,mod[l]) 
          return
        }
        if (typeof mod[l] ==="function"){
          defaultOption.list.push(l)
          //fnlistSet.add(l)
        }else{
          defaultOption.option[l] = mod[l]
        }
      }) 
      //const list = [...fnlistSet]
      postMain({
        list:defaultOption.list ,
        option:pickPostMessageSafe(defaultOption.option),
        //tag:event.tag||""
      })  
    }catch(e){
      errHandle(e as Error)
      
    }
}
onMainMessage(async (event) => { 
  if (event.option){
    //console.log(event.option)
    defaultOption.option =Object.assign(defaultOption.option,event.option) 
  } 
  if (event.reload){
    defaultOption.option={}
  } 
  if (event.files){
    const files:any[] = []
    for (let name of objUrlMap.values()){
      files.push({
        name, 
        db:(await getCurrent(name)).db ||""
      })
    }
 
    postMain({files})
  }
  if (event.remote){
    console.log(event)
    global.baseUrl = event.remote.baseUrl
    global.DirInfo =createStorage({remote:event.remote}) //createDirInfo(event.remote.baseUrl)// {path:event.remote.baseUrl,remote:event.remote}
    //initFileHandle(DirInfo)
    //DirHandle = (DHandle as DirInfoType).DirHandle
  }
  if (event.name || event.tag){ 
     postMain({start:true})
  }
  if (event.name  ) { 
    defaultOption.index = event.name
    await start(event.name) 
  }

  if (  event.tag) { 
    defaultOption.oldTag=[]
    for (let tag of (event.tag as string[]) ){ 
      //console.log(tag,defaultOption.list)
      if (!defaultOption.list.includes(tag)){
        continue 
      }  
      await runFunction(tag) 
      defaultOption.oldTag.push(tag)
    }
    
    if (defaultOption.oldTag.length===0){
      let tag = defaultOption.list.includes("main") ?"main":defaultOption.list[0]
      await runFunction(tag) 
      defaultOption.oldTag.push(tag)
    }
    
    postMain({end:defaultOption.oldTag})
    //console.log(mod,mod['bottom']() )
  }
})
export {};