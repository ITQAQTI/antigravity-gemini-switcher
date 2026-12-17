    function conceal(el){
      if(listPanel===el)return;
      revealNative();
      if(!el||el.contains(newChat)||el.contains(slot)||el.contains(layer))return;
      listPanel=el;
      if(!el.inert){el.inert=true;el.dataset.agRailInert='1'}
      el.setAttribute('data-ag-rail-conceal','');
    }
    function position(el,x,y,w,h){
      const key=[x,y,w,h].map(Math.round).join(',');
      if(el.dataset.rect===key)return;
      el.dataset.rect=key;
      el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
      el.style.width=Math.max(0,Math.round(w))+'px';
      if(h>0)el.style.height=Math.round(h)+'px';
    }
    function inform(left,top,right=8,bottom=8){
      positionCaption(left,top);
      left=fitFlyouts(left,top);
      const box={left:Math.max(0,Math.round(left)),top:Math.max(30,Math.round(top)),right,bottom};
      const key=JSON.stringify(box);
      if(lastBox!==key){lastBox=key;send('box',box)}
    }
    const resize=new ResizeObserver(()=>schedule());
    function anchor(){
      const b=nativeNew(),s=findSidebar(b);
      if(!b||!s||!s.contains(b))return false;
      if(newChat===b&&sidebar===s&&slot?.isConnected)return true;
      revealNative();
      resize.disconnect();
      if(slot)slot.remove();
      newChat=b;sidebar=s;cachedList=null;
      const rect=b.getBoundingClientRect();
      if(rect.top>=28&&rect.top<=90)originalTop=rect.top;
      slot=document.createElement('div');slot.id='ag-inline-side-space';
      slot.setAttribute('aria-hidden','true');
      slot.style.cssText='display:block;position:relative;box-sizing:border-box;height:36px;min-height:36px;flex:0 0 36px;width:100%;pointer-events:none;margin:0;padding:0;';
      let insertion=b;
      for(let p=b.parentElement;p&&p!==s;p=p.parentElement){
        const r=p.getBoundingClientRect();
        if(r.height>rect.height+6||r.width<rect.width-3)break;
        insertion=p;
      }
      insertion.before(slot);
      resize.observe(slot);resize.observe(s);resize.observe(b);
      send('sidebar-ready');
      return true;
    }
    function layout(){
      if(!document.body||!layer.isConnected)return;
      hostPanels();paintNeko();
      if(!anchor()){
        dismissContext();picker.hidden=true;recent.hidden=true;revealNative();inform(8,originalTop);return;
      }
      readSurface(sidebar);
      const box=sidebar.getBoundingClientRect(),btn=newChat.getBoundingClientRect(),space=slot.getBoundingClientRect();
      const visible=box.width>=120&&btn.width>90&&btn.right>100&&space.width>90&&space.height>0&&box.top<innerHeight;
      if(!visible){
        if(modeHeaderVisible){dismiss();dismissContext()}
        modeHeaderVisible=false;picker.hidden=true;recent.hidden=true;revealNative();inform(8,originalTop);
        return;
      }
      modeHeaderVisible=true;
      const left=Math.max(4,box.left+8),width=Math.max(110,box.right-left-8);
      const top=Math.max(0,space.top+1);
      picker.hidden=false;
      position(picker,left,top,width,32);
      const floor=sidebar.querySelector('#ag-sidebar-account-host,#ag-sa-trigger,#ag-sa-avatar-btn,[data-testid="user-menu-button"]');
      const footer=floor?.getBoundingClientRect();
      let bottom=footer?.height>10?Math.min(box.bottom,footer.top-8):box.bottom-6;
      if(!cachedList?.isConnected||!sidebar.contains(cachedList))cachedList=findPanel(sidebar,box,btn);
      const bounds=cachedList?.getBoundingClientRect();
      let start=bounds?.top;
      if(!start||start<btn.bottom+5||start>bottom-70){
        start=btn.bottom+10;
        for(const el of sidebar.querySelectorAll('[data-testid="plugins-button"],[data-testid="automations-button"],a,button')){
          const r=el.getBoundingClientRect();
          if(r.width>box.width*.7&&r.top>btn.top&&r.top<btn.bottom+115 && r.height>20&&r.height<42 &&
             !el.matches('[href^="/c/"],[data-testid="conversation-row-sidebar"]')&&!el.closest('[data-testid="conversation-row-sidebar"]'))start=Math.max(start,r.bottom+10);
        }
      }
      if(bounds?.bottom>start+50&&bounds.bottom<bottom+16)bottom=Math.min(bottom,bounds.bottom);
      const displayList=mode==='gemini'&&bottom>start+24;
      recent.hidden=!displayList;
      if(displayList){
        position(recent,box.left,start,box.width-3,bottom-start);
        railCard.el.hidden=bottom-start<148;
        place();
        if(bounds&&bounds.top>=btn.bottom+3&&bounds.bottom<=bottom+20)conceal(cachedList);
        else revealNative();
      }else{dismissContext();note.hidden=true;revealNative()}
      inform(box.right+1,originalTop);
    }
    function schedule(){
      if(queued)return;
      queued=requestAnimationFrame(()=>{queued=0;layout()});
    }
    const titleNodes=breadcrumb+','+nativePill+',#ag-v2-mtb-shell';
    const observe=new MutationObserver(changes=>{
      if(!newChat?.isConnected||!slot?.isConnected||!sidebar?.isConnected||changes.some(c=>
        c.target===document.body||sidebar?.contains(c.target)||c.target.matches?.(overlaySelector)||
        (active==='gemini'&&c.type==='childList'&&[...c.addedNodes,...c.removedNodes].some(n=>
          n.nodeType===1&&(n.matches?.(titleNodes)||n.querySelector?.(titleNodes))))||
        (c.type==='childList'&&[...c.addedNodes,...c.removedNodes].some(n=>n.nodeType===1&&
          (n.id==='gemini-neko-pet-root'||n.matches?.(overlaySelector)||n.querySelector?.(overlaySelector))))))schedule();
    });
    observe.observe(document.body,{childList:true,subtree:true,attributes:true,
      attributeFilter:['aria-modal','hidden','open','aria-hidden','data-state','data-om-fullpage-active']});
    const overlays=new MutationObserver(()=>schedule());
    let overlayNodes=[];
    function trackOverlays(){
      const nodes=Array.from(document.querySelectorAll(overlaySelector));
      if(nodes.length===overlayNodes.length&&nodes.every((n,i)=>n===overlayNodes[i]))return;
      overlayNodes=nodes;overlays.disconnect();
      for(const node of nodes)overlays.observe(node,{attributes:true,attributeFilter:['class','style','aria-hidden','hidden']});
    }
    document.addEventListener('transitionend',e=>{
      if(e.target===sidebar||e.target===document.body||lastBlocked||e.target?.matches?.(overlaySelector)||e.target===petRoot)schedule();
    },true);
    window.addEventListener('resize',schedule);
