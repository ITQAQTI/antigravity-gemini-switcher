    function stack(){layer.style.zIndex=opened||ctx?'99999':'24'}
    function warn(text){
      clearTimeout(noteTimer);
      note.textContent=text;note.hidden=false;
      const r=recent.getBoundingClientRect();
      position(note,r.left+9,Math.max(6,r.bottom-96),r.width-18);
      noteTimer=setTimeout(()=>{note.hidden=true},4800);
    }
    function place(){
      if(!ctx||actions.hidden)return;
      const r=recent.getBoundingClientRect(),b=ctx.button.getBoundingClientRect();
      const width=Math.min(158,Math.max(104,r.width-16));
      actions.style.maxHeight=Math.max(70,innerHeight-60)+'px';
      const h=actions.offsetHeight;
      const top=b.bottom+4+h<=r.bottom?b.bottom+4:Math.max(36,b.top-h-4);
      position(actions,Math.max(r.left+5,Math.min(b.right-width,r.right-width-7)),top,width);
    }
    function resetContext(focus=false,notify=true){
      if(!ctx)return;
      const old=ctx;
      ctx=null;stack();
      clearTimeout(old.wait);
      old.button.setAttribute('aria-expanded','false');
      actions.hidden=true;guard.hidden=true;
      if(notify)send('dismiss',old.id);
      if(focus&&old.button.isConnected)old.button.focus({preventScroll:true});
    }
    function dismissContext(focus=false){
      if(ctx&&!ctx.running)resetContext(focus);
    }
    function choose(action){
      if(!ctx||ctx.running||!ctx.allowed?.includes(action))return;
      ctx.running=true;
      actions.hidden=true;guard.hidden=false;guard.setAttribute('data-wait','');
      send('choose',{id:ctx.id,action});
    }
    function openContext(row,button,keyMode=false,quick=false){
      if(mode!=='gemini'||!button.isConnected||ctx?.running)return;
      const same=ctx?.button===button;
      dismiss();dismissContext();
      if(same&&!quick)return;
      note.hidden=true;
      const job=ctx={id:++serial,key:row.key,button,keyMode,quick};
      button.setAttribute('aria-expanded','true');
      choices.forEach(b=>b.hidden=true);
      $('#separator').hidden=true;$('#pending').hidden=false;
      stack();
      job.wait=setTimeout(()=>{if(ctx===job&&!job.allowed&&!job.running){actions.hidden=false;place()}},150);
      send('manage',{id:job.id,key:row.key});
    }
    ipc.on('ag-rail:actions',(_e,id,phase,opts)=>{
      if(captionResult(id,phase))return;
      if(!ctx||id!==ctx.id)return;
      if(phase==='menu'){
        clearTimeout(ctx.wait);
        ctx.allowed=opts;
        if(ctx.quick&&opts.includes('rename')){choose('rename');return}
        $('#pending').hidden=true;
        choices.forEach(b=>b.hidden=!opts.includes(b.dataset.action));
        $('#separator').hidden=!opts.includes('delete')||opts.length<2;
        actions.hidden=false;place();
        if(ctx.keyMode)choices.find(b=>!b.hidden)?.focus({preventScroll:true});
      }else if(phase==='dialog'){
        guard.removeAttribute('data-wait');
      }else{
        const focus=ctx.keyMode&&!ctx.running;
        resetContext(focus,false);
        if(phase==='stale')warn('这条会话已发生变化，请重新选择。');
        else if(phase==='busy')warn('请先关闭已打开的 Gemini 菜单或弹窗。');
        else if(phase==='missing')warn('没有找到这条对话的操作按钮，请重新加载 Gemini。');
        else if(phase==='unavailable')warn('未能加载会话操作，请重试或刷新 Gemini。');
      }
    });
    choices.forEach(b=>b.onclick=()=>choose(b.dataset.action));
    scroll.addEventListener('scroll',()=>dismissContext(),{passive:true});
    actions.oncontextmenu=e=>{e.preventDefault();e.stopPropagation()};
    function toggle(next,focus=false){
      if(next)dismissContext();
      opened=next;
      stack();
      menu.hidden=!next;title.setAttribute('aria-expanded',String(next));
      if(next){selectedIndex=mode==='gemini'?0:1;if(focus)menuItems[selectedIndex].focus({preventScroll:true})}
    }
    function renderMode(){
      title.firstElementChild.textContent=mode==='gemini'?'Gemini':'Antigravity';
      menuItems.forEach(b=>b.setAttribute('aria-checked',String(b.dataset.mode===mode)));
      layout();
      if(mode==='gemini')renderList();
    }
    title.onclick=e=>toggle(!opened,e.detail===0);
    menuItems.forEach(b=>b.onclick=()=>{
      const next=b.dataset.mode;
      toggle(false);
      if(next!==mode){mode=next;renderMode();send('mode',next)}
      title.focus({preventScroll:true});
    });
    function dismiss(){if(opened)toggle(false)}
    window.addEventListener('blur',dismiss);
    window.addEventListener('pointerdown',e=>{if(e.target!==layer){dismiss();dismissContext();note.hidden=true}},true);
    shadow.addEventListener('pointerdown',e=>{
      if(!picker.contains(e.target))dismiss();
      if(!actions.contains(e.target)&&!ctx?.button.contains(e.target))dismissContext();
      if(e.target!==note)note.hidden=true;
    });
    shadow.addEventListener('keydown',event=>{
      event.stopPropagation();
      if(event.isComposing)return;
      if(usageDialog.open){
        if(event.key==='Escape'){event.preventDefault();exitDetails()}
        return;
      }
      if(ctx){
        if(event.key==='Escape'){event.preventDefault();dismissContext(true);return}
        if(event.key==='Tab'){dismissContext();return}
        if(!actions.hidden&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
          event.preventDefault();
          const all=choices.filter(b=>!b.hidden);
          if(!all.length)return;
          const i=all.indexOf(shadow.activeElement);
          const next=event.key==='Home'?0:event.key==='End'?all.length-1:event.key==='ArrowDown'?(i+1)%all.length:(i<=0?all.length-1:i-1);
          all[next].focus({preventScroll:true});return;
        }
      }
      if(event.key==='Escape'){
        event.preventDefault();
        if(opened){toggle(false);title.focus({preventScroll:true})}
        else if(typing)search(false);
        return;
      }
      if(!picker.contains(event.target))return;
      if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
        event.preventDefault();
        if(!opened){toggle(true,true);return}
        selectedIndex=event.key==='Home'?0:event.key==='End'?1:1-selectedIndex;
        menuItems[selectedIndex].focus({preventScroll:true});
      }else if(event.key==='Tab')dismiss();
    });
    shadow.addEventListener('click',e=>e.stopPropagation());
    function search(on){
      typing=on;
      $('#railHeading').hidden=on;
      $('#find').hidden=!on;
      if(on){
        expanded=true;scroll.hidden=false;$('#section').setAttribute('aria-expanded','true');
        filter.focus({preventScroll:true});
      }else{filter.value='';renderList()}
    }
    $('#search').onclick=()=>search(true);
    $('#clear').onclick=()=>search(false);
    $('#section').onclick=()=>{
      expanded=!expanded;scroll.hidden=!expanded;
      $('#section').setAttribute('aria-expanded',String(expanded));
    };
    $('#more').onclick=()=>send('more');
    filter.oninput=()=>renderList();
    filter.onkeydown=e=>{if(e.key==='Enter')items.querySelector('button')?.click()};
    function renderList(){
      const query=filter.value.trim().toLocaleLowerCase();
      const rows=history.rows.filter(r=>r.title.toLocaleLowerCase().includes(query));
      const highlight=active==='gemini'?history.current:'';
      const sig=JSON.stringify([history.state,rows,query,history.more]);
      if(sig!==listSig){
        const top=scroll.scrollTop;
        listSig=sig;
        const frag=document.createDocumentFragment();
        for(const row of rows){
          const entry=document.createElement('div'),b=document.createElement('button'),span=document.createElement('span'),button=document.createElement('button');
          entry.className='entry';
          b.type='button';b.className='chat';b.title=row.title;b.dataset.key=row.key;span.textContent=row.title;b.appendChild(span);
          b.onclick=()=>send('pick',row.key);
          button.type='button';button.className='dots';button.innerHTML=dots;
          button.title='更多操作';button.setAttribute('aria-label','更多操作');
          button.setAttribute('aria-description',row.title);
          button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-controls','actions');
          button.setAttribute('aria-expanded','false');button.id='more-'+row.key;
          button.onclick=e=>openContext(row,button,e.detail===0);
          entry.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();openContext(row,button,true)};
          entry.onkeydown=e=>{
            if(e.key==='F2'||e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
              e.preventDefault();e.stopPropagation();openContext(row,button,true,e.key==='F2');
            }
          };
          entry.append(b,button);frag.appendChild(entry);
        }
        dismissContext();
        items.replaceChildren(frag);status.replaceChildren();
        status.hidden=!!rows.length;$('#more').hidden=!!query||!history.more;
        if(!rows.length){
          const labels={
            loading:'正在加载会话…',login:'登录 Gemini 后可查看历史会话。',
            empty:'还没有最近的会话。',error:'暂时无法加载会话。',missing:'没有匹配的会话。'
          };
          const state=query?'missing':history.state;
          status.textContent=labels[state]||labels.empty;
          if(['login','error','empty'].includes(state)){
            const b=document.createElement('button');
            b.textContent=state==='login'?'打开 Gemini 登录':state==='error'?'重新加载':'新建会话';
            b.onclick=()=>send(state==='login'?'resume':state==='error'?'retry':'new');status.appendChild(b);
          }
        }
        scroll.scrollTop=top;lastSelected=null;lastCount=rows.length;
      }
      if(lastSelected!==highlight){
        items.querySelectorAll('.chat').forEach(el=>el.setAttribute('aria-current',String(el.dataset.key===highlight)));
        lastSelected=highlight;
      }
    }
