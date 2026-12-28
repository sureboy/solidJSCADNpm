<!-- src/routes/view/+page.svelte -->
<script lang="ts">
import DownMenu from "#lib/components/DownMenu.svelte"; 
import { Canvas } from '@threlte/core'
import Menu from '#lib/components/Menu.svelte'   
//import { csg2Geo,type csgObj } from "#lib/function/csg2Three.js"; 
import { onMount } from 'svelte'; 
import {  Vector3,WebGLRenderer } from 'three';
import OrthoScene,{
  refreshCamera,refreshCameraInit,
  type ConfigType,
  type geometrysType}  from '#lib/components/OrthoScene.svelte'; 
//import DownMenu from "#lib/components/DownMenu.svelte"; 
import Camera,{toggleCamera}  from "#lib/components/Camera.svelte";
import MainMenu ,{
  //moduleInit,
  setOptionBtn} from "#lib/components/MainMenu.svelte";  
//import Exchange,{QRCodeHandle } from '#lib/components/Exchange.svelte';  
import {type ThrelteContext } from '@threlte/core'
//import tsBlankSpace from "ts-blank-space";
import { getWorker } from '#lib/worker/globalWorker.ts';
//import {type DirInfoType} from "#lib/function/fileHandle.ts"
//import {type DirInfoType,type DirHandleType,createDirInfo} from "#lib/function/fileHandle.ts"
//import { getWorker,terminateWorker } from '#lib/worker/globalWorker.js';
import {downloadOpfsAsTarGz} from '#lib/function/tar.ts'
import {handleViewMsg} from '#lib/components/viewMsg.svelte'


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
  title:"SolidJScad",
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
const setMaxSize = (geometrys:geometrysType)=>{
  //const sizeArray = []
  const MaxSize = new Vector3(); 
  geometrys.forEach((v)=>{
    v.geometry.forEach(g=>{ 
      g.geo.computeBoundingBox();
      const box = g.geo.boundingBox;
      const size = new Vector3(); 
      box?.getSize(size) 
      if (size.x>MaxSize.x) MaxSize.setX(size.x)
      if (size.y>MaxSize.y) MaxSize.setY(size.y)
      if (size.z>MaxSize.z) MaxSize.setZ(size.z)

      //sizeArray.push(size)
    })
  })
  
  solidControlConfig.MaxSize.set(MaxSize.x,MaxSize.y,MaxSize.z)
  let helpSize = MaxSize.x>MaxSize.z?MaxSize.x:MaxSize.z;
  if (MaxSize.y>helpSize){
    helpSize = MaxSize.y
  }
  if (helpSize>solidControlConfig.GridSize ){
    solidControlConfig.GridSize  = Math.ceil(helpSize )+1 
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
let worker:Worker|undefined = undefined
let runOnServer =$state(false)
onMount(async () => {   
  const baseUrl = new URL('/src/',window.location.origin) 
  const hashKey = window.location.hash.slice(1)
  if (hashKey){
    if (hashKey==="server"){
      runOnServer = true
    }else{
      //runOnServer = false
      try{
        const hashConfig =JSON.parse(decodeURIComponent( hashKey))
        if ('runOn' in hashConfig){
          runOnServer = hashConfig['runOn'] ==="server"
        }
      }catch(e){}
    }
    
  }else{ 
    const cadConfig = await fetch(new URL("solidjscad.json",baseUrl)) 
    if (cadConfig.ok){
      const cadconf = await cadConfig.json()
      if ('runOn' in cadconf)
      runOnServer = cadconf['runOn'] ==="server"
    }
  }
  worker = await getWorker(
    (e:any)=>{
    const newData =  e.data;
    //console.log("newData",newData)
    handleViewMsg(newData,
    {get:(()=>geometrys),
    clear:()=>{geometrys=[]}},
    (v)=>{
      worker?.postMessage(v)
    })
    if (newData.err ){
      errMessageHandle(e)  
      return; 
    }  
    if (newData.option){
      setOptionBtn(newData.option,(option:any)=>{
        //getWorker().then(w=>{
        geometrys = []
        //console.log(option)
        const tag:string[] = []
        for (let k =0;k<window.localStorage.length;k++){
          const t = window.localStorage.key(k)
          if (t)
            tag.push(t)
        }
        worker?.postMessage({tag,option}) 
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
      setMaxSize(geometrys)
      refreshCameraTimer = setTimeout(()=>{ 
        refreshCameraInit(solidControlConfig  )
      },1000) as any
      
      if (!showMenu) showMenu = true
      //eventSource?.close();
      stopTicker=true;
      //console.log("end",newData.end);
      (newData.end as string[]).forEach(tag=>{
        
        const dom = document.getElementsByName(tag)
        for (let [i,el] of dom.entries()){
          if (el instanceof HTMLInputElement) {
            el.checked=true
            return
          }
        }
      }) 
    } 
  },runOnServer)      
  //solidControlConfig.title = runOnServer?'Server':'Client'
  if (runOnServer){
    worker?.postMessage({
      name:"runOnServer",
      tag :(()=>{
        const tag:string[] = []
        if (window.localStorage.length===0){
          tag.push("main")
        }else{
          for (let k =0;k<window.localStorage.length;k++){
            const t = window.localStorage.key(k)
            if (t)
              tag.push(t)
          }
        }
        return tag
      })()
    })
    return;
  }
  //console.log(runOnServer)
  //await fetch("/")
  //console.log(baseUrl)
  const r = await fetch(new URL("package.json",baseUrl))
  if (!r.ok){
    return;
  }
  let rootUrl = baseUrl.href
  const pkgOpt =await r.json()
  if (pkgOpt.main){
    rootUrl = new URL(pkgOpt.main,baseUrl).href
    //console.log(rootUrl,window.location)
  }
  if (pkgOpt.name){
    solidControlConfig.title = pkgOpt.name
  }
  let includeImport:{[k:string]:string}={}
  if (pkgOpt.dependencies){
    for (let n of Object.keys(pkgOpt.dependencies)){
      includeImport[n] =  new URL( "/modules/"+n , baseUrl).toString()
    }
  }
  const include_import_r =  await fetch("/lib/include_import.json" )
  if (include_import_r.ok){
    const db = await include_import_r.json() 
    for (const k of Object.keys(db)){
      db[k] = new URL(db[k],window.location.origin).toString()
    }
    Object.assign(includeImport,db) 
  }
 
  

  worker?.postMessage({
    includeImport ,
    StorageOptions:{remote:{
      baseUrl:rootUrl,//.slice(0,i+1)
      //rootUrl,
    }},
    name:"."+rootUrl.slice(rootUrl.lastIndexOf("/")),
    tag :(()=>{
      const tag:string[] = []
      if (window.localStorage.length===0){
        tag.push("main")
      }else{
        for (let k =0;k<window.localStorage.length;k++){
          const t = window.localStorage.key(k)
          if (t)
            tag.push(t)
        }
      }
      return tag
    })()
  })  
});
async function files(w?: Worker) {
  //const w = await getWorker()
  return new Promise<any[]>((resolve ,reject)=>{ 
    const t =setTimeout(() => {
      reject('time out')
        w?.removeEventListener('message',getList)
    }, 3000);
    const getList = (e:MessageEvent)=>{
      if (e.data.files){
        
        w?.removeEventListener('message',getList)
        resolve(e.data.files)
        clearTimeout(t)
      }
    }
    w?.addEventListener('message',getList) 
    w?.postMessage({files:true})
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
const openEditPage = ()=>{
  const width =window.screen.width/2;
  const height =window.screen.height ;
  const left = width ;
  const top =0;
  window.open('',
  "editPopup",
  `width=${width},height=${height},left=${left},top=${top}`)
}
let title= $derived(solidControlConfig.title +"-"+(runOnServer?'Server':'Client'))
</script>
<svelte:head><title>{title}</title>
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
 
<Menu>
<MainMenu show={showMenu} {title}  ></MainMenu>
{#if showMenu}
<Camera {Clickhandle}   ></Camera>
<DownMenu   
    {title}  {DownHandle}
  >
  {#if !runOnServer}
      <button style="height:48:px;line-height:48px;cursor: pointer;" onclick={async (e)=>{
      console.log(e)
      const fileName = `${title}.tar.gz`
      try{
 
        if (window.confirm(`Download ${fileName}  now?`)){ 
          await (async ()=>{
            const f = await files(worker)
            console.log(f)
            return downloadOpfsAsTarGz(f,fileName)
          })()
          //await downloadOpfsAsTarGz(DirInfo,fileName) 
        }
      }catch(err){
        
        console.error(err)
        window.alert(err)
      }
    }} >Gzip</button>  
  <div style="color:white;text-align: left;">
    <a href="/edit.html" target="editPopup"    onclick={()=>{
      openEditPage()
    }} >onlineEdit</a>
    </div>
    {/if}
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