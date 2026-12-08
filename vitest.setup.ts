import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { Dexie } from "dexie";

// Point Dexie and the native vault at the in-memory IndexedDB so tests run
// against real IndexedDB semantics in the Node environment.
Dexie.dependencies.indexedDB = indexedDB;
Dexie.dependencies.IDBKeyRange = IDBKeyRange;
Object.defineProperty(globalThis, "indexedDB", { value: indexedDB, configurable: true });
Object.defineProperty(globalThis, "IDBKeyRange", { value: IDBKeyRange, configurable: true });
