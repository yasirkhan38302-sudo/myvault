// Private storage: app's own folder (not visible in Gallery or File Manager)
const FS = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Filesystem;
const mem = {}; // only used when testing in a normal browser
const VS = {
  async write(p,u8){
    if(!FS){mem[p]=u8;return}
    await FS.writeFile({path:'vault/'+p,data:VC.b64(u8),directory:'DATA',recursive:true});
  },
  async read(p){
    if(!FS)return mem[p]||null;
    try{const r=await FS.readFile({path:'vault/'+p,directory:'DATA'});return VC.unb64(r.data)}catch(e){return null}
  },
  async remove(p){
    if(!FS){delete mem[p];return}
    try{await FS.deleteFile({path:'vault/'+p,directory:'DATA'})}catch(e){}
  }
};
