
export async function getWorker(onmessage?:(e:MessageEvent)=>void,runOnServer?:boolean ) {

  try{ 
    const globalWorker =runOnServer?(new (await import(`@solidjscad/worker/src/workerAgent.ts?worker`)).default()):(new (await import(`@solidjscad/worker/src/worker.ts?worker`)).default())// new (await import(`${workerPath}?worker`)).default() || null; 
    if (globalWorker && onmessage){
      globalWorker.onmessage = onmessage;
    }
    return globalWorker;
  }catch(err){
    //console.error(err)
    throw err;
    
  } 
}
