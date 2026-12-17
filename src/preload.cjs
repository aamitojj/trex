'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('trex',Object.freeze({state:()=>ipcRenderer.invoke('trex:state'),plan:input=>ipcRenderer.invoke('trex:plan',input),act:action=>ipcRenderer.invoke('trex:act',action)}));
