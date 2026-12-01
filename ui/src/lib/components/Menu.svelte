<script lang="ts" module>
let DialogDiv:HTMLDivElement 
let title = $state("")
export const getDialogDiv = (t?:string)=>{
  if (t)
    title = t
  return DialogDiv
}
</script>
<script lang="ts"> 
import Dialog from '#lib/components/Dialog.svelte';  
const {
  
  children,
}:{
  children?:any,
 
} = $props() 

</script>

<div style="position: absolute;left:5px;top:5px;z-index: 11;cursor: pointer;" class="pointer-events-auto" >

{@render children?.()} 
 
</div>

<Dialog {title}   >
  <div bind:this={DialogDiv}></div> 
</Dialog>