<script>
 import { onMount, tick } from 'svelte'
 import { Terminal, Folder, BookOpen, GraduationCap, UserRound, X, Search, Maximize, Minimize, Settings2, Monitor, ChevronDown, ArrowRight, Cpu, HardDrive, PanelLeft, Plus, Minus, LogOut, Check, CircleHelp, ArrowDownToLine } from '@lucide/svelte'
 import logo from '../../assets/shaughv-logo.png'
 import { Guest } from './guest'
 import { attach } from './terminal'
 import Explorer from './Explorer.svelte'
 import Study from './Study.svelte'
 import Account from './Account.svelte'

 const classic=new URLSearchParams(location.search).get('design')!=='modern'
 const name=classic?'Classic DOS':'Modern Terminal'
 const guest=new Guest()
 const tools=[['Files',Folder,'F2'],['Library',BookOpen,'F3'],['Learn Linux',GraduationCap,'F4']]
 let panel=$state('Files'), visible=$state(innerWidth>800), small=$state(innerWidth<=800), boot=$state('Preparing console')
 let selected=$state(''), editor=$state(), editorClass=$state(), explorer, terminal,node, ready=$state(false), failed=$state(false)
 let dims=$state(''), find=$state(false), searchText=$state(''),searchBox=$state(), menu=$state(''), error=$state(''), auth=$state(false),account=$state(false)
 let clock=$state(''), lines=$state(false), glow=$state(false), full=$state(false), ctrl=$state(false), errorTimer
 let activity=$state({cpu:false,disk:false}),cpu=$state(Array(45).fill(0)),disk=$state(Array(45).fill(0))
 let current={cpu:false,disk:false}
 let viewHeight=$state(window.visualViewport?.height || innerHeight)
 let closed=false


 function report(message) {
   error=message;clearTimeout(errorTimer);errorTimer=setTimeout(()=>error='',7000)
 }
 function focus(){
   tick().then(()=>{ if(!selected&&!auth&&!find&&!menu&&!small)terminal?.term.focus() })
 }
 function show(next){
   menu='';visible=next!==panel||!visible
   panel=next
   if(next==='Files')explorer?.refresh()
   focus()
 }
 function refresh(){explorer?.refresh()}
 async function open(path){
   if(editor&&!editor.mayClose())return
   if(small)visible=false
   try{
     editorClass=(await import('./Editor.svelte')).default
     selected=path
   }catch(e){report(e.message)}
 }
 function close(){
   if(editor&&!editor.mayClose())return false
   selected='';focus();return true
 }
 function insert(text){
   if(!ready || !close())return
   if(small)visible=false
   menu='';terminal.term.paste(text);tick().then(()=>terminal.term.focus())
 }
 async function toggleSearch(){
   if(!close())return
   menu='';find=!find
   if(small)visible=false
   await tick()
   if(find)searchBox.focus()
   else {terminal.search.clearDecorations();focus()}
 }
 async function fullscreen(){
   try{ if(document.fullscreenElement)await document.exitFullscreen()
     else await document.documentElement.requestFullscreen()
   }catch(e){report(e.message)}
 }
 function toggle(next){menu=menu===next?'':next;focus()}
 function keys(e){
   if(auth)return
   if(e.key==='Escape'){
     if(menu){e.preventDefault();menu='';focus()}
     else if(find)toggleSearch()
     else if(small&&visible){visible=false;focus()}
     return
   }
   if(e.target.closest('.editing,input:not(.xterm-helper-textarea)'))return
   const choice=tools.find(t=>t[2]===e.key)
   if(classic&&(choice||['F1','F6','F9'].includes(e.key))&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
     e.preventDefault();e.stopPropagation()
     if(choice)show(choice[0])
     else if(e.key==='F1')toggle('Help')
     else if(e.key==='F6')toggleSearch()
     else toggle('View')
   }
 }
 function accessory(key){
   if(key==='Ctrl'){ctrl=!ctrl;focus();return}
   const codes={Esc:'\x1b',Tab:'\t','←':'\x1b[D','↑':'\x1b[A','↓':'\x1b[B','→':'\x1b[C'}
   guest.type(codes[key]||(ctrl?String.fromCharCode(key.toUpperCase().charCodeAt(0)&31):key))
   ctrl=false;focus()
 }
 function size(){
   viewHeight=window.visualViewport?.height||innerHeight
   const next=innerWidth<=800
   if(next!==small){small=next;visible=!small}
 }
 async function bootMachine(){
   try{
     terminal=await attach(node,guest,classic,(c,r)=>dims=c+' × '+r)
     if(closed)return
     await guest.start(classic?'dos':'modern',terminal.term,(message,fail=false)=>{boot=message;failed=fail},(k,v)=>{
       current[k]=v
       if(v)activity[k]=true
     })
     if(closed)return
     terminal.term.options.disableStdin=false
     terminal.term.attachCustomKeyEventHandler(e=>{
       if((e.metaKey||e.ctrlKey&&e.shiftKey)&&e.key.toLowerCase()==='f'){
         if(e.type==='keydown'){e.preventDefault();toggleSearch()}return false
       }
       if(ctrl&&e.key.length===1){
         if(e.type==='keydown'){e.preventDefault();accessory(e.key)}return false
       }
       return true
     })
     ready=true;focus()
   }catch(e){boot=e.message;failed=true;console.error(e)}
 }
 function setTime(){clock=new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false})}
 onMount(()=>{
   setTime()
   const timer=setInterval(setTime,15000)
   const sample=setInterval(()=>{
     if(document.hidden)return
     cpu=[...cpu.slice(1),Number(activity.cpu)]
     disk=[...disk.slice(1),Number(activity.disk)]
     activity={...current}
   },300)
   window.visualViewport?.addEventListener('resize',size)
   window.addEventListener('keydown',keys,true)
   bootMachine()
   return ()=>{
     closed=true;clearInterval(timer);clearInterval(sample);clearTimeout(errorTimer)
     window.visualViewport?.removeEventListener('resize',size)
     window.removeEventListener('keydown',keys,true)
     terminal?.dispose();guest.close()
   }
 })
</script>
<svelte:head><title>ShaughVM · {name}</title><link rel="icon" href={logo}/></svelte:head>
<svelte:window onresize={size} onclick={e=>{if(!e.target.closest('.popup,.trigger')){menu=''}}}/>
<svelte:document onfullscreenchange={()=>full=!!document.fullscreenElement}/>
<div class:dos={classic} class:modern={!classic} class:lines class:glow class="app" style={'height:'+viewHeight+'px'}>
 <div class="shell" inert={auth}>
 <header>
  <button class="brand trigger" onclick={()=>toggle('System')}><img src={logo} alt=""/>ShaughVM<ChevronDown size={15}/></button>
  <nav>
   {#each tools as [text,Icon]}
     <button onclick={()=>show(text)} class:active={panel===text&&visible}><Icon size={17}/>{text}</button>
   {/each}
   {#if classic}<button class="trigger" onclick={()=>toggle('View')}>View</button>
    <button class="trigger" onclick={()=>toggle('Help')}>Help</button>{/if}
  </nav>
  <div class="spacer"></div>
  {#if classic}<span class="clock">{clock}</span>{:else}
    <button class="icon trigger" title="Settings" onclick={()=>toggle('View')}><Settings2 size={18}/></button>
  {/if}
  <button class="account" onclick={()=>{menu='';auth=true}}>
   {#if account}<LogOut size={17}/>Alex · Sign out{:else}<UserRound size={16}/>Sign in{/if}
  </button>
 </header>
 {#if menu}
   <div class="popup" class:settings={menu==='View'} class:help={menu==='Help'}>
     <div class="popup-title"><strong>{menu==='System'?'ShaughVM':menu}</strong><button class="icon" aria-label="Close menu" onclick={()=>toggle(menu)}><X size={17}/></button></div>
     {#if menu==='System'}
       <small>Design previews</small>
       {#each [['modern','Modern Terminal'],['dos','Classic DOS']] as [key,label]}
         <a href={'?design='+key} target="_blank" rel="noreferrer"><Monitor size={17}/>{label}{#if label===name}<Check size={15}/>{/if}</a>
       {/each}
       <button onclick={()=>toggle('Help')}><CircleHelp size={17}/>Keyboard shortcuts</button>
       <button onclick={()=>toggle('View')}><Settings2 size={17}/>Display settings</button>
     {:else if menu==='View'}
       <div class="line">Text size<div class="spacer"></div>
        <button class="icon" title="Smaller text" onclick={()=>terminal.zoom(-1)}><Minus size={17}/></button>
        <button class="icon" onclick={()=>terminal.zoom(0)}>Reset</button>
        <button class="icon" title="Larger text" onclick={()=>terminal.zoom(1)}><Plus size={17}/></button>
       </div>
       {#if classic}
        <label><input type="checkbox" bind:checked={lines}/>CRT scanlines</label>
        <label><input type="checkbox" bind:checked={glow}/>Phosphor glow</label>
       {/if}
       <button onclick={()=>{visible=!visible;menu='';focus()}}><PanelLeft size={17}/>{visible?'Hide':'Show'} panel</button>
       <button onclick={()=>{fullscreen();menu=''}}><Maximize size={17}/>Toggle fullscreen</button>
     {:else}
       <p>Use Tab to complete names, ↑ for command history, Ctrl+C to interrupt and Ctrl+L to clear.</p>
       <p>Use Ctrl+Shift+F or ⌘F to search terminal output.</p>
       <p>Click an example in the library to insert it. Press Enter to run it.</p>
     {/if}
   </div>
 {/if}
 <main class:split={visible} class:editingOpen={selected}>
  <section class="screen" class:obscured={small&&visible}>
   <div class="titlebar">
     <button title="Return to terminal" class="tab" onclick={()=>{close();focus()}}><Terminal size={17}/>{classic?'Terminal':'bash'}{#if !classic}<span>~/</span>{/if}</button>
     <div class="spacer"></div>
     <button class="icon" title="Search terminal" onclick={toggleSearch}><Search size={17}/></button>
     <button class="icon" title="Clear scrollback" onclick={()=>{terminal.term.clear();focus()}}><ArrowDownToLine size={17}/></button>
     <button class="icon" title="Fullscreen" onclick={fullscreen}>{#if full}<Minimize size={16}/>{:else}<Maximize size={16}/>{/if}</button>
   </div>
   <div class="terminal-area" bind:this={node}></div>
   {#if !ready||failed}
     <div class="boot" class:failed role="status">{#if !failed}<i></i>{/if}{boot}{#if failed}<button class="btn" onclick={()=>location.reload()}>Retry</button>{/if}</div>
   {/if}
   {#if find}
    <div class="finder"><input bind:this={searchBox} placeholder="Find in terminal" bind:value={searchText} oninput={e=>terminal.search.findNext(e.target.value,{incremental:true})} onkeydown={e=>{if(e.key==='Enter')terminal.search.findNext(searchText)}}/>
     <button title="Next" onclick={()=>terminal.search.findNext(searchText)}><ArrowRight size={16}/></button>
     <button title="Close search" onclick={toggleSearch}><X size={17}/></button>
    </div>
   {/if}
   {#if selected&&editorClass}
     {#key selected}
       {@const Editor=editorClass}
       <Editor bind:this={editor} vm={guest} path={selected} {close} {report} {refresh}/>
     {/key}
   {/if}
   {#if small&&!selected}
    <div class="accessory">
     {#each ['Esc','Ctrl','Tab','←','↑','↓','→','/','-','~'] as key}
       <button class:active={ctrl&&key==='Ctrl'} onpointerdown={e=>e.preventDefault()} onclick={()=>accessory(key)}>{key}</button>
     {/each}
    </div>
   {/if}
  </section>
  <aside hidden={!visible}>
    <div class="titlebar">
      {#if panel==='Files'}<Folder size={18}/>{:else if panel==='Library'}<BookOpen size={18}/>{:else}<GraduationCap size={19}/>{/if}
      {panel}<div class="spacer"></div>
      <button class="icon" title="Close panel" onclick={()=>{visible=false;focus()}}><X size={18}/></button>
    </div>
    <div class="content" hidden={panel!=='Files'}><Explorer bind:this={explorer} vm={guest} {open} {report} ready={ready&&!failed}/></div>
    <div class="content" hidden={panel==='Files'}>
     {#if ready}<Study bind:panel vm={guest} {insert} {refresh} {report} {classic} {account}/>{:else}<p class="pad">{boot}</p>{/if}
    </div>
    {#if panel==='Files'}
      <section class="monitor">
       <div class="label"><Cpu size={16}/>Machine activity</div>
       {#each [['CPU',cpu],['Disk',disk]] as [kind,values]}
        <div class="meter"><span>{kind}</span>
         <div class="plot">{#each values as high}<i class:high></i>{/each}</div>
         <small>{values.at(-1)?'Busy':'Idle'}</small>
        </div>
       {/each}
      </section>
    {/if}
  </aside>
 </main>
 {#if classic}
  <footer class="shortcuts">
   {#each [['F1','Help'],['F2','Files'],['F3','Library'],['F4','Learn Linux'],['F6','Find'],['F9','View']] as [key,label]}
     <button class="trigger" onclick={()=>{if(key==='F1'||key==='F9')toggle(label);else if(key==='F6')toggleSearch();else show(label)}}><kbd>{key}</kbd>{label}</button>
   {/each}
   <div class="spacer"></div>
   <div class="online"><i class:ready></i>{ready?'Debian 12':failed?'Offline':'Booting'}</div><span>{dims}</span>
  </footer>
 {:else}
  <footer class="statusbar">
   <span class="online"><i class:ready></i>{ready?'Debian 12':failed?'Offline':'Booting'}</span>
   <span>i386</span><span>{dims}</span><div class="spacer"></div>
   <span><HardDrive size={14}/> Local disk</span>
   <a href="https://cheerpx.io" rel="noreferrer" target="_blank">Powered by CheerpX</a>
  </footer>
 {/if}
 <div class="mobile-nav">
  <button class:active={!visible} onclick={()=>{visible=false;close()}}><Terminal size={18}/>Terminal</button>
  {#each tools as [text,Icon]}
   <button onclick={()=>show(text)} class:active={visible&&panel===text}><Icon size={18}/>{text}</button>
  {/each}
 </div>
 {#if error}<button class="error" onclick={()=>error=''}>{error}<X size={18}/></button>{/if}
 </div>
 {#if auth}<Account {classic} signout={account} finish={value=>{account=value;auth=false;focus()}}/>{/if}
</div>
