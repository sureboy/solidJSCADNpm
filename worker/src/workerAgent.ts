import {postMain,onMainMessage,getTransferableList} from '#lib/utils/workerLib.ts'; 
const runEvent =  (url:string|URL)=>{
  //console.log(main)
  const eventSource = new EventSource(url);
  //fetch("http://localhost:3000/run")
  eventSource.onopen = ()=>{
    postMain({start:true})
  }
  eventSource.onmessage = async (event) => {
    const msg = JSON.parse(event.data);
    let transfer:Transferable[] = [] 
    if (msg.tag){ 
        for (const [k,v] of Object.entries(msg)){ 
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
                    msg[k] = new Ctor(data);
                    continue
                }
                }
                msg[k] = data 
            }catch(err){
                console.error(err)
                return
                //newData[k]=undefined
            }        
            } 
        }
        
        getTransferableList(msg,transfer) 
        //postMain(msg,transfer)  
        //return 
    }
    postMain(msg,transfer)
    
  };
  
  eventSource.onerror = (err) => { 
    eventSource.close(); 
  };
  
  
  //return () => {
  //      eventSource?.close();
  //  }
}
const baseUrl = new URL('/start/',self.location.origin)
const initFetch =async (option?:any)=>{
    await fetch(new URL('/init',self.location.origin),{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',   // ⚠️ 必须,否则 req.body 是 undefined
        },
        body:(option?JSON.stringify(option):undefined)
    }).then(r=>{ 
        if (r.ok){
            r.json().then(db=>{
                postMain(db) 
            }) 
        }
    })
}
//initFetch()
onMainMessage(async (event) => {
    console.log("event",event)
    if (event.name || event.option){
        await initFetch(event.option) 
    }
    if (event.tag){
        const uri = new URL((event.tag as string[]).join("/"),baseUrl)
        //if (event.option)
            //uri.searchParams.set('option', encodeURIComponent(JSON.stringify(event.option)));
        runEvent(uri)
    }
})
export {};