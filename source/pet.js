'use strict';
// A small, network-disabled surface in the same window. The original local HUD
// retains its images, state, sounds, gestures, menu, preferences and drag logic.
(()=>{
  const {ipcRenderer:ipc}=require('electron');
  if(window.top!==window||location.protocol!=='data:')return;
  addEventListener('DOMContentLoaded',()=>{
    document.body.innerHTML=`<style>
      *{box-sizing:border-box;-webkit-app-region:no-drag;user-select:none}
      body,html{background:transparent!important;overflow:hidden;width:100%;height:100%;margin:0;color:#142348}
      button{position:absolute;border:0;background:none;padding:0;margin:0;outline:0;cursor:pointer;font-family:"Segoe UI","Microsoft YaHei UI",sans-serif}
      button:focus-visible{outline:1px solid #8aa9ff;outline-offset:-2px}
      #avatar{touch-action:none;transform-origin:50% 100%;transition:transform .11s ease-out}
      #avatar.grab{cursor:grabbing;transform:scale(1.055,.91)}
      #avatar>div,img{width:100%;height:100%;pointer-events:none}
      #avatar.mirror>div{transform:scaleX(-1)}
      img{display:block;object-fit:contain;object-position:bottom right;animation:float 4.4s ease-in-out infinite;-webkit-user-drag:none}
      img[data-pose=xd]{animation:poke .38s ease-out}
      img[data-pose=eat]{animation:eat .68s ease-in-out infinite}
      img[data-pose=grin],img[data-pose=wait]{animation:grin .9s ease-in-out infinite}
      @keyframes float{50%{transform:translateY(-2.5px)}}
      @keyframes poke{0%{transform:scale(1.04,.94) rotate(-2deg)}45%{transform:scale(.97,1.04) rotate(2deg)}}
      @keyframes eat{35%{transform:translateY(1px) scale(1.02,.98)}70%{transform:translateY(-2px) scale(.99,1.02)}}
      @keyframes grin{0%,100%{transform:rotate(-1deg)}50%{transform:translateY(-3px) rotate(1.5deg)}}
      @media(prefers-reduced-motion:reduce){img,img[data-pose]{animation:none}}
      #thought{background:#fff;border:2px solid #293978;border-radius:52% / 55%;color:#172751;padding:7px 15px;font-size:12px;line-height:1.4;font-weight:560}
      #thought:after,#thought:before{content:'';position:absolute;background:#fff;border:1.6px solid #293978;border-radius:100%;right:25%;top:99%;width:14px;height:8px}
      #thought:before{top:calc(100% + 12px);width:7px;height:5px;right:21%}
      #thought.top:after,#thought.top:before{top:auto;bottom:99%}
      #thought.top:before{bottom:calc(100% + 12px)}
      #thought.mirror:before,#thought.mirror:after{left:25%;right:auto}
      #thought.mirror:before{left:21%}
      #text{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;text-align:center;white-space:pre-line}
      #text.quota{font-weight:700;font-variant-numeric:tabular-nums}
    </style><button id="thought" hidden><span id="text"></span></button><button id="avatar" aria-label="Gemini 猫娘挂件"><div><img alt="" draggable="false"></div></button>`;
    const btn=document.getElementById('avatar'),img=btn.querySelector('img'),bubble=document.getElementById('thought'),text=document.getElementById('text');
    const send=(kind,e)=>ipc.send('ag-rail:pet-input',kind,e.clientX||0,e.clientY||0);
    let drag=null;
    btn.onpointerdown=e=>{
      if(e.button!==0||drag!==null)return;
      drag=e.pointerId;btn.classList.add('grab');btn.setPointerCapture(drag);
      send('down',e);e.preventDefault();
    };
    btn.onpointermove=e=>{if(e.pointerId===drag)send('move',e)};
    function release(e){
      if(e.pointerId!==drag)return;
      drag=null;btn.classList.remove('grab');
      send(e.type==='pointerup'?'up':'cancel',e);
    }
    btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=release;
    btn.onclick=e=>{if(e.detail===0&&drag===null){send('down',e);send('up',e)}};
    btn.oncontextmenu=e=>{e.preventDefault();send('context',e)};
    bubble.onclick=e=>send('bubble',e);
    bubble.onmouseenter=e=>send('enter',e);
    bubble.onmouseleave=e=>send('leave',e);
    ipc.on('ag-rail:draw-pet',(_e,cfg)=>{
      if(cfg.source&&img.getAttribute('src')!==cfg.source)img.src=cfg.source;
      if(img.dataset.pose!==cfg.pose)img.dataset.pose=cfg.pose;
      btn.classList.toggle('mirror',cfg.side);
      Object.assign(btn.style,{width:cfg.width+'px',height:cfg.height+'px',left:cfg.left+'px',top:cfg.up+'px',opacity:String(cfg.opacity)});
      bubble.hidden=!cfg.bubble;
      if(cfg.bubble){
        bubble.classList.toggle('mirror',cfg.side);bubble.classList.toggle('top',cfg.top);
        Object.assign(bubble.style,{width:cfg.bw+'px',height:cfg.bh+'px',left:'4px',top:(cfg.top?cfg.height+12:2)+'px',fontSize:Math.min(14,Math.max(10,cfg.bw/16))+'px'});
        const q=cfg.bubble,fmt=n=>Number.isFinite(n)?n+'%':'—';
        text.classList.toggle('quota',q.kind==='quota');
        text.textContent=q.kind==='quota'?'Gemini 剩余额度\n当前 '+fmt(q.now)+'   本周 '+fmt(q.week):q.text;
      }
    });
  },{once:true});
})();
