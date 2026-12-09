<script lang="ts">  
import Edit from "#lib/components/Edit.svelte";  
const newPackageCode:string = `/*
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
import {
    type messageObj
} from 'worker/src/lib/function/ImportParser'
let value = $state(newPackageCode)
const ready =async ()=>{
    const channel = new BroadcastChannel( "edit" )
    channel.addEventListener("message",(e:MessageEvent<{
        type:string,
        msg:messageObj
    }>)=>{
        switch (e.data.type){
            case "init":
                channel.postMessage({type:"read",msg:{name:e.data.msg.name}})
                return
            case "read":
                value = e.data.msg.db
                return
        }
    })
    channel.postMessage({type:"init"}) 
} 
</script>

<Edit {ready}   {value} ></Edit>   