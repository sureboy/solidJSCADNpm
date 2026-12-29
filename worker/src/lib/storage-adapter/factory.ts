// factory.ts
import type { StorageOptions } from './types.ts';
//import  { StorageAdapter   } from './adapter.ts';
import { OPFSStorage } from './opfs.ts';
import { IDBStorage } from './idb.ts';
//import { NodeFSStorage } from './nodefs.ts';
import { RemoteStorageAdapter } from './remote-adapter.ts';
export function isNode(): boolean {
  return typeof process !== 'undefined' && 
         process.versions != null && 
         process.versions.node != null;
}
export function createStorage(options: StorageOptions = {}) {
  const { dbName, storeName, baseDir, remote  ,rootDir = '', } = options;
  if (remote){
    return new RemoteStorageAdapter(remote)
  }
  if (!isNode()) {
    // 浏览器
    if (typeof navigator !== 'undefined' && 'storage' in navigator && 'getDirectory' in navigator.storage) {
      return new OPFSStorage(rootDir);
    }
    // 降级 IndexedDB
    return new IDBStorage(
      dbName || 'FileStorage',
      storeName || 'files',
      rootDir
    );
  }
  // Node.js
  //const  { NodeFSStorage } = await import('./nodefs.ts')
  //return new NodeFSStorage(baseDir|| './', rootDir);
}