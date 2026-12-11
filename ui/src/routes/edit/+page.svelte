<script lang="ts">  
import Edit,{updateEdit} from "#lib/components/Edit.svelte"; 
import {
    type messageObj
} from 'worker/src/lib/function/ImportParser'
//let value = $state(newPackageCode)
let channel: BroadcastChannel|undefined // = undefined
const globalOpt = {
    index:"",
    list:[]
}
const ready =async ()=>{
    channel = new BroadcastChannel( "edit" )
    channel.addEventListener("message",(e:MessageEvent<{
        type:string,
        msg:messageObj
    }>)=>{
        switch (e.data.type){
            case "init":
                globalOpt.index = e.data.msg.name
                globalOpt.list = e.data.msg.db
                channel?.postMessage({type:"read",msg:{name:e.data.msg.name}})
                return
            case "read":
                //value = e.data.msg.db
                updateEdit({
                    name:e.data.msg.name,
                    db:e.data.msg.db,
                    changeValue,
                    list:globalOpt.list,
                    readFile:(name:string)=>{
                        channel?.postMessage({type:"read",msg:{name}})
                    }
                })
                //setTimeout(()=>initPanel(e.data.msg.db),1000 )
                return
        }
    })
    channel.postMessage({type:"init"}) 
    
} 
const changeValue = (v:messageObj)=>{
    console.log(v)
}
</script>

<Edit {ready}  {changeValue}  ></Edit>   