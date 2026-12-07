<!-- src/routes/view/+page.svelte -->
<script lang="ts">
import DownMenu from "#lib/components/DownMenu.svelte"; 
import { Canvas } from '@threlte/core'
import Menu from '#lib/components/Menu.svelte'   
import { csg2Geo,type csgObj } from "#lib/function/csg2Three.js"; 
import { onMount } from 'svelte'; 
import {  Vector3,WebGLRenderer } from 'three';
import OrthoScene,{
  refreshCamera,refreshCameraInit,
  type ConfigType,
  type geometrysType}  from '#lib/components/OrthoScene.svelte'; 
//import DownMenu from "#lib/components/DownMenu.svelte"; 
import Camera,{toggleCamera}  from "#lib/components/Camera.svelte";
import MainMenu ,{moduleInit,setOptionBtn} from "#lib/components/MainMenu.svelte";  
//import Exchange,{QRCodeHandle } from '#lib/components/Exchange.svelte';  
import {type ThrelteContext } from '@threlte/core'
//import tsBlankSpace from "ts-blank-space";
import { getWorker,terminateWorker } from '#lib/worker/globalWorker.ts';
//import {type DirInfoType} from "#lib/function/fileHandle.ts"
//import {type DirInfoType,type DirHandleType,createDirInfo} from "#lib/function/fileHandle.ts"
//import { getWorker,terminateWorker } from '#lib/worker/globalWorker.js';
import {downloadOpfsAsTarGz} from '#lib/function/tar.ts'
import {
  BufferGeometry,
} from "three";  
//import type {EntryInfo,ListDirectoryOptions,WriteStream,RemoteStorageOptions} from "worker/src/lib/storage-adapter/types.ts"

//    import { blob } from 'node:stream/consumers';
//import {postMain,onMainMessage,getTransferableList} from "worker/src/lib/utils/workerLib.js"
//import { dev } from '$app/env';
//    import { loadConfigFromFile } from 'vite';
//let DirInfo:DirInfoType|undefined =$state(undefined)
let geometrys:geometrysType = $state([])
let stopTicker = $state(false) 
let showMenu = $state(false) 
let errHtml:HTMLElement
let refreshCameraTimer:any
const solidControlConfig:ConfigType = $state({  
  Light:true,
  Axes:true,Grid:true,main:[],
  isOrthographic:false,
  MaxSize :new Vector3(),
  GridSize:10, 
  getAspect:()=>{
    if (!solidControlConfig.Context)return 1
    const {size} = solidControlConfig.Context
    return size.current.width/size.current.height
  } 
})
let beginTime =  0
let showRunTime = $state(0)
const  tickRunTime =()=>{
  let t = ( Date.now() - beginTime)/1000
  if (stopTicker){
    showRunTime=t
    return;
  }
  if ((t|0) !== (showRunTime|0)){
    showRunTime =t
  }
  requestAnimationFrame(tickRunTime);
} 
const Clickhandle=(k:string|{[key:string]:any}|null)=>{
  if (!k)return;
  if (typeof k === 'string'){
      //console.log(k)
    switchView(k)
    return
  }
  if (k.id in solidControlConfig){
      (solidControlConfig as {[key:string]:any})[k.id] = k.checked
  }
}  


const setMaxSize = (geometry:BufferGeometry)=>{
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = new Vector3(); 
  box?.getSize(size) 
  if (size.x>solidControlConfig.MaxSize.x) solidControlConfig.MaxSize.setX(size.x)
  if (size.y>solidControlConfig.MaxSize.y) solidControlConfig.MaxSize.setY(size.y)
  if (size.z>solidControlConfig.MaxSize.z) solidControlConfig.MaxSize.setZ(size.z)

  let helpSize = size.x>size.z?size.x:size.z;
  if (size.y>helpSize){
    helpSize = size.y
  }
  if (helpSize>solidControlConfig.GridSize ){
    solidControlConfig.GridSize  = Math.ceil(helpSize )+1 
  } 
}
const updateGeometrys = (data:{tag:string}&csgObj)=>{
  //console.log("update",data)
  const geo = csg2Geo(data,{} )
  if (geo){ 
    //console.log(geo);
    (()=>{
      for (const g of geometrys){
        if (g.tag===data.tag){
          g.geometry.push(geo)  
          return
        }
      }
      geometrys.push( {geometry:[geo],tag:data.tag,show:true })
      //console.log("push",geometrys.length)
    })()  

    setMaxSize(geo.geo) 
  }  
}
const errMessageHandle =async (e:MessageEvent<{err:any}>)=>{
  let text = ""
  if (e.data.err.message){
    const p = document.createElement("span")
    p.textContent = e.data.err.message
    p.style.color="red"
    text=e.data.err.message+'\r\n';
    errHtml.appendChild(p)
  }
  if (e.data.err.parsedStack){ 
     const files = []
    for (let v of (e.data.err.parsedStack as {
      name?:string,
      fileName?:string,
      source?:string,
      fileText?:string}[])) {
      //console.log(v)
      text+=v.source+'\r\n';
      //const _p = document.createElement('p')
      if (v.fileName){
        const a =document.createElement('a')  
        a.style.color="red" 
        a.href=v.fileName
        a.target="_blank"
        a.textContent=v.source||"" 
        //_p.appendChild(a)
        if (v.fileText){ 
          files.push("//source file:"+(v.name||v.fileName))
          files.push(v.fileText)  
        }
        errHtml.append(document.createElement("br"),a)
      }else{
        const _p = document.createElement('p')
        _p.textContent = v.source||""
        errHtml.append(document.createElement("br"),_p)
      } 
    }
    text += files.join("\r\n")
  }  
  //errHtml.innerHTML="" 
  const helpA =document.createElement('a')
  helpA.textContent = "Let AI analyze the errMsg.txt"
  helpA.target="_blank"
  helpA.style.color="red" 
  helpA.href = URL.createObjectURL(new Blob([text])) 
  errHtml.append(document.createElement("br"),helpA) 
  fetch("/err",{
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    method:"POST",
    body:text}).then(r=>{
    if (r.ok){
      r.json().then(db=>{
        console.log(db)
      })
    }
  })
}

onMount(async () => {  
  let rootUrl = decodeURIComponent( window.location.hash.slice(1))
  if (!rootUrl){
    const r = await fetch("/src/package.json")
    if (!r.ok){
      return;
    }
    const pkgOpt =await r.json()
    if (pkgOpt.main){
      rootUrl = new URL(pkgOpt.main,window.location.origin+"/src/").href
      //console.log(rootUrl,window.location)
    }
    if (pkgOpt.name){
      solidControlConfig.title = pkgOpt.name
    }
  }
  //DirInfo = createDirInfo(rootUrl)// {path:rootUrl,remote:{baseUrl:rootUrl}}
  //const name =(window.location.hash.slice(1)||"/src/index.js") 
  //const u = new URL(name,rootUrl)

  const initOpt = {
    remote:{
      baseUrl:rootUrl,//.slice(0,i+1)
      //rootUrl,
    },
    name:"."+rootUrl.slice(rootUrl.lastIndexOf("/")),
    tag:window.localStorage.getItem("main")||"main"
  } 
  //console.log(initOpt)
  const w = await getWorker((e:any)=>{
    if (e.data.err ){
      errMessageHandle(e)  
      return; 
    } 
    //console.log(e)
    const newData =  e.data;
    if (newData.tag){ 
      updateGeometrys(newData)
    }
    if (newData.list){ 
      //console.log(newData)
      moduleInit( 
      { get geometrys() { return geometrys; }, 
        Clickhandle:( v: string ,e: boolean)=>{
          //console.log("runEvent",value)
          //console.log(e)
          /*
          if (typeof v!=="string"){
            getWorker().then(w=>{
              geometrys = []
              w.postMessage({tag:window.localStorage.getItem("main")||"main",option:v})
            })
            return
          } */
          if (e){
            (()=>{
              //const i = value.indexOf('?')
              //let v = v
              //if (i===-1){
              for (const g of geometrys){
                if (g.tag ===v){
                  g.show = true
                  return
                }
              }
              //}else{
              //  v = value.slice(0,i)
                //geometrys = [] 

              //} 
              if (window.localStorage.getItem("main") !== v){
                window.localStorage.setItem("main",v  )
              } 
              //getWorker().then(w=>{
              w.postMessage({tag:v})
              //})
              //runEvent(value)
            })()
          }else{
            for (const g of geometrys){
              if (g.tag ===v){
                g.show=false
                return
              }
            }
          }          
        },
        //key:"",
        //path:"test",
        list:newData.list,
        //option:newData.option
      } ) 
    }
    if (newData.option){
      setOptionBtn(newData.option,(option:any)=>{
        //getWorker().then(w=>{
        geometrys = []
        console.log(option)
        w.postMessage({tag:window.localStorage.getItem("main")||"main",option})
        //})
      })
    }
    if (newData.start){
      if (errHtml) errHtml.innerHTML=""
      solidControlConfig.GridSize=10
      solidControlConfig.MaxSize.set(10,10,10)
      showMenu=false
      stopTicker=false
      beginTime=Date.now() 
      tickRunTime() 
    }
    if (newData.end){
      clearTimeout(refreshCameraTimer)
      refreshCameraTimer = setTimeout(()=>{
        refreshCameraInit(solidControlConfig  )
      },1000) as any
      
      if (!showMenu) showMenu = true
      //eventSource?.close();
      stopTicker=true
      const dom = document.getElementsByName(newData.end)
      for (let [i,el] of dom.entries()){
        if (el instanceof HTMLInputElement) {
          el.checked=true
          break
        }
      }
      //console.log("end",dom)
    }

  }) 
  w.postMessage(initOpt) 
   /*
  if (DirInfo.DirHandle)
    DirInfo.DirHandle = Object.assign(DirInfo.DirHandle,{ async files() {
      return new Promise((resolve ,reject)=>{
         w.postMessage({files:true})
        const t =setTimeout(() => {
          reject('time out')
           w.removeEventListener('message',getList)
        }, 3000);
        const getList = (e:MessageEvent)=>{
          if (e.data.files){
            w.removeEventListener('message',getList)
            resolve(e.data.files)
            clearTimeout(t)
          }
        }
        w.addEventListener('message',getList)
       
      })
     
    }})//?.files = ()
    */
});
async function files() {
  const w = await getWorker()
  return new Promise<any[]>((resolve ,reject)=>{ 
    const t =setTimeout(() => {
      reject('time out')
        w.removeEventListener('message',getList)
    }, 3000);
    const getList = (e:MessageEvent)=>{
      if (e.data.files){
        
        w.removeEventListener('message',getList)
        resolve(e.data.files)
        clearTimeout(t)
      }
    }
    w.addEventListener('message',getList) 
    w.postMessage({files:true})
  })  
}
function switchView(direction:string) {
  if (direction==="camera"){ 
    solidControlConfig.isOrthographic = toggleCamera()==='Orthographic'
    setTimeout(()=>{
      refreshCameraInit(solidControlConfig )
    })
    return;
  }  
  refreshCamera(direction,solidControlConfig.isOrthographic,solidControlConfig.MaxSize)
}  
 
const DownHandle = (fn:(e:any)=>Promise<void>|void)=>{
  const {Axes,Grid } = solidControlConfig 
  solidControlConfig.Axes=false;
  solidControlConfig.Grid=false;
  setTimeout(async ()=>{
    await fn(solidControlConfig.Context) 
    solidControlConfig.Axes=Axes;
    solidControlConfig.Grid=Grid; 
  }) 
}
const getContext = (Context: ThrelteContext<WebGLRenderer>)=>{
  solidControlConfig.Context = Context
}
//let editBtn:HTMLAnchorElement
</script>
<svelte:head><title>{solidControlConfig.title||"SolidJScad"}</title>
<style>
  body {
  margin: 0;
}
</style>
</svelte:head>
<div   class="preview"> 
<Canvas   >
 <OrthoScene {geometrys} {solidControlConfig}  {getContext} ></OrthoScene>
</Canvas>  
 
 <Menu    >
<MainMenu show={showMenu}  ></MainMenu>
{#if showMenu}
<Camera {Clickhandle}   ></Camera>
   <DownMenu  DownTarGz={async (name)=>{
    //if (DirInfo)
    const f = await files()
    console.log(f)
      return downloadOpfsAsTarGz(f,name)
   }}
    title = {solidControlConfig.title||"SolidJScad"} {DownHandle}
  >
   
</DownMenu>
{/if}
{#if !stopTicker}
  <div style="color:white;text-align: left;"  ><p class="spinner" >...</p><p>{showRunTime}s</p></div>
 {/if}
 
  <div style="color:white;text-align: left;">
 
   {#if stopTicker}<p>{showRunTime}s</p>{/if}
  </div>
 <div style="color:white;text-align: left;" data-err="err" bind:this={errHtml}></div>
</Menu>


</div>
 
<style>

.preview {
  width: 100vw; 
  height: 100vh;
  font-family: system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  font-weight: 400;

  color-scheme: light dark;
  color: rgba(255, 255, 255, 1);
  background-color: #242424;

  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
 
.spinner {
  width: 24px; height: 24px;
  border: 3px solid #eee;
  border-top-color: #333;
  border-radius: 50%;
  animation: spin .8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>