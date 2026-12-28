
export type baseConfig = {
    //__dirname?:string,
    workerNum?:number,
    Port?:number,workerDir?:string,
    srcDir:string,uiDir?:string,
    logDir?:string
    index?:string,
}

export const defaultConfig:baseConfig = { 
    //__dirname:dirname(fileURLToPath(import.meta.url)),
    srcDir : "",
    //uiDir: 'ui',
    //tmpDir : join(tmpdir(), 'solidjscad-storage')
}