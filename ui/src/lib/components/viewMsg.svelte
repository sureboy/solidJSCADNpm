<script lang="ts" module>
import { csg2Geo,type csgObj } from "#lib/function/csg2Three.ts"; 
//import {  Vector3,WebGLRenderer,BufferGeometry } from 'three';
import  { 
  type geometrysType}  from '#lib/components/OrthoScene.svelte'; 
  import  {moduleInit} from "#lib/components/MainMenu.svelte";  
 
//let geometrys:geometrysType = $state([])
 
const updateGeometrys =async (newData:{tag:string,[k:string]:any}&csgObj,geometrys:geometrysType)=>{
  //console.log("update",data)
  for (const [k,v] of Object.entries(newData)){ 
    if (v && typeof v ==="object"  && "url" in v && "__type" in v){
      try{
        const res  = await fetch(v.url as string) 
        if (!res.ok){
          return
        }
        const data = await  res.arrayBuffer() 
        if (v.__type!=="ArrayBuffer"){
          const Ctor = (globalThis as any)[v.__type as string];
          if (Ctor) {
            newData[k] = new Ctor(data);
            continue
          }
        }
        newData[k] = data 
      }catch(err){
        console.error(err)
        return
        //newData[k]=undefined
      }        
    } 
  }
  const geo = csg2Geo(newData,{} )
  if (geo){ 
    //console.log(geo);
    (()=>{
      for (const g of geometrys){
        if (g.tag===newData.tag){
          g.geometry.push(geo)  
          return
        }
      }
      geometrys.push( {geometry:[geo],tag:newData.tag,show:true })
      //console.log("push",geometrys.length)
    })()  

    //setMaxSize(geo.geo) 
  }  
}
export const handleViewMsg = (newData:{
  //url?:string,
  tag:string,
  //option:any,
  list:any}& csgObj,
  HandleGeometrys:{
    get:()=>geometrysType,
    clear:()=>void
  },
  postMessage:(v:any)=>void,

)=>{
    if (newData.tag){ 
      updateGeometrys(newData,HandleGeometrys.get())
    }
    if (newData.list){ 
      HandleGeometrys.clear()
      //console.log(newData)
      moduleInit( 
      { geometrys:HandleGeometrys.get(),
        //get geometrys() { return geometrys; }, 
        Clickhandle:( v: string ,e: boolean)=>{
          //let tag = (window.localStorage.getItem("main") ||"").split(",")
          if (e){
            window.localStorage.setItem(v,"show"  );
            (()=>{ 
              for (const g of HandleGeometrys.get()){
                if (g.tag ===v){
                  g.show = true
                  return
                }
              } 
              postMessage({tag:[v] }) 
            })()
          }else{
            window.localStorage.removeItem(v)
            for (const g of HandleGeometrys.get()){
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
 
     

}
</script>