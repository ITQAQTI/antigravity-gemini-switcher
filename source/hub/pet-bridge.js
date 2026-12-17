    function paintNeko(){
      const root=document.getElementById('gemini-neko-pet-root');
      if(petRoot!==root){
        petWatch.disconnect();petRoot=root;petFrame='';
        root?.toggleAttribute('data-rail-mirror',petProxy);
        if(root)petWatch.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','data-pose','style','src']});
      }
      const frame=root?.querySelector('.gn-frame.is-active')||root?.querySelector('.gn-frame');
      const url=frame?.getAttribute('src');
      if(!root||!url||root.hidden||root.style.display==='none'||active!=='gemini'){
        if(lastPet){lastPet='';petFrame='';send('pet',null)}
        return;
      }
      const r=root.getBoundingClientRect();
      if(r.width<35||r.height<35){if(lastPet){lastPet='';petFrame='';send('pet',null)}return}
      const cl=root.classList,hit=root.querySelector('.gn-thought-hit');
      let bubble=null;
      if(cl.contains('is-bubble-open')&&hit&&!cl.contains('is-panel-open')){
        const words=hit.textContent.trim().slice(0,150);
        const quota=hit.querySelector('.gn-th-bars')||(!hit.querySelector('.gn-th-line')&&/额度|5h/i.test(words));
        if(quota)bubble={kind:'quota'};
        else if(words)bubble={kind:'message',text:words};
      }
      const changed=petFrame!==url;
      if(changed){petFrame=url;petNumber++}
      const model={x:Math.round(r.left),y:Math.round(r.top),width:Math.round(r.width),height:Math.round(r.height),
        side:cl.contains('is-left'),top:cl.contains('is-top'),bubble,key:petNumber,
        scale:Number(root.style.getPropertyValue('--gn-bubble-scale'))||1,
        opacity:Number(root.style.opacity)||1,pose:root.dataset.pose||'idle'};
      const sig=JSON.stringify(model);
      if(sig!==lastPet){
        lastPet=sig;if(changed)model.source=url;
        send('pet',model);
      }
    }
    let petFrameId=0;
    const petWatch=new MutationObserver(()=>{
      if(petFrameId)return;
      petFrameId=requestAnimationFrame(()=>{petFrameId=0;paintNeko();hostPanels()});
    });
    ipc.on('ag-rail:pet-on',(_e,on)=>{
      petProxy=!!on;
      petRoot?.toggleAttribute('data-rail-mirror',petProxy);
    });
    ipc.on('ag-rail:pet-event',(_e,kind,x,y)=>{
      if(!petRoot?.isConnected||active!=='gemini')return;
      const avatar=petRoot.querySelector('.gn-avatar-btn'),thought=petRoot.querySelector('.gn-thought-hit');
      const args={bubbles:true,cancelable:true,composed:true,clientX:x,clientY:y,button:0};
      if(kind==='context'){
        avatar?.dispatchEvent(new MouseEvent('contextmenu',{...args,button:2}));
      }else if(kind==='bubble'||kind==='enter'||kind==='leave'){
        thought?.dispatchEvent(new MouseEvent(kind==='bubble'?'click':'mouse'+kind,args));
      }else if(['down','move','up','cancel'].includes(kind)){
        avatar?.dispatchEvent(new PointerEvent('pointer'+kind,{...args,pointerId:7021,pointerType:'mouse',isPrimary:true,buttons:kind==='down'||kind==='move'?1:0}));
      }
      paintNeko();hostPanels();
    });
