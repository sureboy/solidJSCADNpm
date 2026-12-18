import MyWorker from 'worker/src/worker.ts?worker';
import MyWorkerAgent from 'worker/src/workerAgent.ts?worker';
//let globalWorker: Worker | null = null; 
 
export async function getWorker(onmessage?:(e:MessageEvent)=>void,runOnServer?:boolean ) {

  //if (!globalWorker) {
    
    try{ 
      const globalWorker =runOnServer?new MyWorkerAgent():new MyWorker()// new (await import(`${workerPath}?worker`)).default() || null; 
      if (globalWorker && onmessage){
        globalWorker.onmessage = onmessage;
      }
      return globalWorker;
    }catch(err){
      //console.error(err)
      throw err;
      
    } 
  //}
  
}
/*
export function terminateWorker() {
  globalWorker?.terminate();
  globalWorker = null;
}*/