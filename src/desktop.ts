export type NativeFile={path:string;bytes:number[]};
export type SaveResult={path:string;canceled?:boolean};
export type DesktopApi={bindProject:(id:string,path:string)=>Promise<void>;openProject:()=>Promise<NativeFile|null>;saveProject:(args:{id:string;name:string;bytes:number[];saveAs:boolean})=>Promise<SaveResult>;showLog:()=>Promise<void>;setDirty:(dirty:boolean)=>void;onCloseRequested:(cb:()=>Promise<void>)=>()=>void;finishClose:(ok:boolean,dirty:boolean)=>void};
declare global {interface Window {desktop?:DesktopApi}}
