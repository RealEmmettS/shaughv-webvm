<script>
 import {Folder,FolderOpen,FileText,FileCode,FilePlus,FolderPlus,ArrowUp,House,Upload,RefreshCw,Eye,EyeOff,Download,Check,X} from '@lucide/svelte'
 import {home,parent,join} from './guest'
 let {vm,open,report,ready}=$props()
 let path=$state(home),files=$state([]),showHidden=$state(false),create=$state(''),name=$state(''),picker,loading=$state(false)
 let visible=$derived(files.filter(f=>showHidden||!f.name.startsWith('.')))
 let request=0
 export async function refresh(to=path){
   if(!ready)return
   const id=++request
   loading=true
   try{
     const result=await vm.list(to)
     if(id===request){path=to; files=result;create=''}
   }catch(e){report(e.message)}
   finally{if(id===request)loading=false}
 }
 $effect(()=>{if(ready) refresh(home)})
 async function add(){
   if(!name.trim()||name.includes('/')||['.','..'].includes(name))return report('Enter a single filename.')
   try{
     const file=join(path,name)
     await vm.create(file,create==='folder')
     if(create==='file')open(file)
     name='';await refresh()
   }catch(e){report(e.message)}
 }
 async function download(file){
   try{
    const data=await vm.read(file.path)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(data);a.download=file.name;a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
   }catch(e){report(e.message)}
 }
 async function upload(items){
   const target=path
   try{
     for(const file of Array.from(items)){
       if(!file.name||file.name.includes('/'))continue
       const dest=join(target,file.name)
       await vm.script('set -C; cat /data/in > "$1"',[dest],new Uint8Array(await file.arrayBuffer()))
     }
   }catch(e){report(e.message)}
   finally{picker.value='';refresh()}
 }
 const size = n => n<1024?n+' B':(n/1024).toFixed(1)+' KB'
</script>
<div class="files" role="region" aria-label="Files" ondragover={e=>e.preventDefault()} ondrop={e=>{e.preventDefault();upload(e.dataTransfer.files)}}>
 <input hidden multiple type="file" bind:this={picker} onchange={()=>upload(picker.files)}/>
 <div class="tools">
  <button title="Home directory" onclick={()=>refresh(home)}><House/></button>
  <button title="Parent folder" disabled={path==='/'} onclick={()=>refresh(parent(path))}><ArrowUp/></button>
  <button title="Refresh" onclick={()=>refresh()}><RefreshCw class={loading?'spin':''}/></button>
  <div class="spacer"></div>
  <button title="New file" onclick={()=>{create='file';name=''}}><FilePlus/></button>
  <button title="New folder" onclick={()=>{create='folder';name=''}}><FolderPlus/></button>
  <button title="Upload files" onclick={()=>picker.click()}><Upload/></button>
  <button title="Show hidden files" aria-pressed={showHidden} onclick={()=>showHidden=!showHidden}>{#if showHidden}<EyeOff/>{:else}<Eye/>{/if}</button>
 </div>
 <div class="filepath"><FolderOpen size={16}/><span title={path}>{path}</span></div>
 {#if create}
  <form class="tools" onsubmit={e=>{e.preventDefault();add()}}>
   <input placeholder={'New '+create+' name'} bind:value={name} required/>
   <button title="Create" type="submit"><Check/></button>
   <button title="Cancel" type="button" onclick={()=>create=''}><X/></button>
  </form>
 {/if}
 <div class="flist">
  {#if path!==home && path!=='/'}<button class="file" onclick={()=>refresh(parent(path))}><Folder/>..</button>{/if}
  {#each visible as f}
    <div class="fileline">
      <button class="file" title={f.path+' · '+f.mode} onclick={()=>f.dir?refresh(f.path):open(f.path)}>
        {#if f.dir}<Folder class="folder"/>{:else if /\.(c|py|lua|rb|js)$/.test(f.name)}<FileCode/>{:else}<FileText/>{/if}
        <span>{f.name}</span><small>{f.dir?'<DIR>':size(f.size)}</small>
      </button>
      {#if !f.dir}<button class="download" title={'Download '+f.name} onclick={()=>download(f)}><Download size={15}/></button>{/if}
    </div>
  {:else}
    <p class="pad">{loading||!ready?'Reading disk…':'Empty folder'}</p>
  {/each}
 </div>
 <div class="count">{visible.length} {visible.length===1?'item':'items'}<span class="spacer"></span>Drop files here</div>
</div>
