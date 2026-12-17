    const caption=$('#ag-inline-caption'),veil=$('#ag-inline-veil');
    caption.innerHTML=gemSpark+'<span dir="auto"></span>'+menuDown;
    let capInfo=null,capJob=null,capTimeout=0;
    const breadcrumb='[aria-label="Breadcrumb" i],[aria-label="面包屑"],[data-testid="conversation-breadcrumb"]';
    const nativePill='#ag-session-status-pill-host,#ag-status-pill-menu-host';
    const previouslyHidden=new Set();
    function coverWorkTitle(nodes){
      for(const el of previouslyHidden){
        if(nodes.has(el))continue;
        el.removeAttribute('data-ag-rail-title-off');
        if(el.hasAttribute('data-ag-rail-title-inert')){
          el.inert=false;el.removeAttribute('data-ag-rail-title-inert');
        }
        previouslyHidden.delete(el);
      }
      for(const el of nodes){
        if(previouslyHidden.has(el))continue;
        previouslyHidden.add(el);
        el.setAttribute('data-ag-rail-title-off','');
        if(!el.inert){el.inert=true;el.setAttribute('data-ag-rail-title-inert','')}
      }
    }
    function positionCaption(left,top){
      if(active!=='gemini'){
        if(previouslyHidden.size)coverWorkTitle(new Set());
        if(!caption.hidden)caption.hidden=true;
        return;
      }
      const nodes=new Set();
      let anchor=null;
      for(const el of document.querySelectorAll(breadcrumb)){
        const r=el.getBoundingClientRect();
        if(r.height>0&&r.top<top&&r.bottom<=top+8&&r.height<64&&r.left>=left-32){
          nodes.add(el);if(!anchor||r.left<anchor.left)anchor=r;
        }
      }
      for(const el of document.querySelectorAll(nativePill)){
        nodes.add(el);
        const container=el.closest('li')?.closest('ol')?.parentElement;
        if(container&&!container.contains(layer)&&container!==document.body){
          const r=container.getBoundingClientRect();
          if(r.height>0&&r.top<top&&r.bottom<=top+8&&r.left>=left-32&&r.height<64){
            nodes.add(container);anchor=anchor||r;
          }
        }
      }
      coverWorkTitle(nodes);
      const x=Math.max(4,Math.round(anchor?anchor.left-5:Math.max(left+4,173)));
      const y=Math.max(1,Math.round(anchor?anchor.top+anchor.height/2-14:top/2-13));
      let right=innerWidth-240;
      for(const el of document.querySelectorAll('#ag-v2-mtb-shell,#ag-classic-topbar-strip-host,#ag-om-main-capsule-host,[data-testid="window-controls"]')){
        const r=el.getBoundingClientRect();
        if(r.width>0&&r.left>x&&r.top<top)right=Math.min(right,r.left-10);
      }
      const room=Math.floor(right-x);
      caption.hidden=room<54;
      const mark=[x,y,room].join(',');
      if(mark!==caption.dataset.rect){
        caption.dataset.rect=mark;
        caption.style.left=x+'px';caption.style.top=y+'px';
        caption.style.maxWidth=Math.max(0,Math.min(430,room))+'px';
      }
    }
    function updateCaption(next){
      if(capJob&&capJob.key!==next?.key){
        send('dismiss',capJob.id);capJob=null;clearTimeout(capTimeout);
      }
      capInfo=next;
      if(!next){caption.hidden=true;caption.querySelector('span').textContent='';caption.removeAttribute('title');caption.removeAttribute('aria-label');return}
      if(capJob?.message)return;
      const text=next.title||'Gemini',label=next.key?'管理 Gemini 会话，'+text:text;
      const span=caption.querySelector('span');
      if(span.textContent!==text)span.textContent=text;
      caption.title=next.key?text+' · 管理 Gemini 会话':text;
      caption.disabled=!next.key;
      caption.setAttribute('aria-label',label);
      if(next.key){
        caption.setAttribute('aria-haspopup','menu');
        caption.setAttribute('aria-expanded',String(!!capJob));
      }else{
        caption.removeAttribute('aria-haspopup');caption.removeAttribute('aria-expanded');
      }
    }
    function openCaption(quick=false){
      if(active!=='gemini'||!capInfo?.key||lastBlocked||usageDialog.open||ctx?.running||capJob)return;
      dismiss();dismissContext();note.hidden=true;
      const r=caption.getBoundingClientRect();
      capJob={id:++serial,key:capInfo.key};
      caption.setAttribute('aria-expanded','true');
      send('title-manage',{id:capJob.id,key:capInfo.key,title:capInfo.title,x:r.left,y:r.bottom+4,quick});
    }
    caption.onclick=()=>openCaption();
    caption.oncontextmenu=e=>{e.preventDefault();openCaption()};
    caption.onkeydown=e=>{
      if(e.key==='F2'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();openCaption(e.key==='F2')}
    };
    function captionResult(id,phase){
      if(capJob?.id!==id)return false;
      if(phase==='dialog'||phase==='menu')return true;
      const feedback={missing:'请先刷新 Gemini 会话列表',busy:'请先关闭 Gemini 中的弹窗',unavailable:'未能打开菜单，请重试'};
      if(feedback[phase]){
        capJob.message=true;
        caption.querySelector('span').textContent=feedback[phase];
        caption.setAttribute('aria-expanded','false');
        capTimeout=setTimeout(()=>{capJob=null;updateCaption(capInfo)},2300);
      }else{capJob=null;updateCaption(capInfo)}
      return true;
    }
