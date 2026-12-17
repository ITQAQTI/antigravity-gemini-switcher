    function buildCard(wide){
      const el=document.createElement('div');
      el.id=wide?'ag-gemini-usage-account':'ag-gemini-usage';
      if(wide)el.setAttribute('wide','');
      const root=el.attachShadow({mode:'closed'});
      root.innerHTML=`<style>
        :host{display:block;flex:none;margin:5px 10px 0;color:var(--fg,#ececf1);--key:#99bcff;--violet:#c4afff;--hint:#a3a3ad;--rule:#ffffff16;--hover:#ffffff0a;container-type:inline-size}
        :host([light]){color:#24252b;--key:#3367c8;--violet:#7951bb;--hint:#5c5d64;--rule:#0002;--hover:#00000008}
        :host([wide]){margin:0 0 18px;border:1px solid var(--rule);border-radius:13px;background:var(--hover);overflow:hidden}
        *{box-sizing:border-box;font:13px/1.42 "Segoe UI","Microsoft YaHei UI",sans-serif;letter-spacing:0;color:inherit}
        [hidden]{display:none!important}
        .unit{position:relative;padding:5px 0 0;border-top:1px solid var(--rule);user-select:none}
        button{background:none;cursor:pointer;pointer-events:auto;outline:none;border:none;text-align:left;padding:0;border-radius:8px;app-region:no-drag;-webkit-app-region:no-drag}
        button:hover{background:var(--hover)}
        button:focus-visible{outline:1.5px solid var(--key);outline-offset:-2px}
        button[disabled]{opacity:.55;cursor:default}
        .open{display:block;width:100%;padding:4px 6px 6px}
        .top{display:flex;align-items:center;min-height:23px;gap:6px;padding-right:28px}
        .top b{font-weight:550;font-size:13px;white-space:nowrap}
        .top i{font:600 10px/15px "Segoe UI",sans-serif;padding:0 4px;color:var(--hint);background:var(--rule);border-radius:4px;letter-spacing:.4px}
        svg{display:block;flex:none}
        .refresh{display:grid;place-items:center;position:absolute;right:1px;top:7px;width:26px;height:26px;color:var(--hint)}
        .refresh svg{stroke:currentColor;stroke-width:1.55;stroke-linejoin:round;stroke-linecap:round;fill:none}
        .metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin-top:5px;font-variant-numeric:tabular-nums}
        .line{display:flex;align-items:center;justify-content:space-between;gap:3px}
        .line small,.hint,.stamp,.reset{font-size:11.5px;color:var(--hint)}
        .line small{white-space:nowrap}
        .line strong{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
        .track,.fill{display:block;border-radius:6px;height:4px;background:var(--rule);overflow:hidden}
        .track{margin:5px 0 2px}.fill{background:var(--key)}.week .fill{background:var(--violet)}
        .low .fill{background:#f2a46b}
        .hint{display:block;margin-top:4px}
        .stamp,.reset{display:none}
        :host([wide]) .unit{padding:0;border:0}
        :host([wide]) .open{display:grid;align-items:center;grid-template-columns:minmax(132px,1fr) 2.3fr;gap:15px;padding:14px 52px 15px 16px}
        :host([wide]) .top{padding-right:0;gap:7px}
        :host([wide]) .metrics{margin:0;gap:22px}
        :host([wide]) .top b{font-size:14px}
        :host([wide]) .line strong{font-size:16px}
        :host([wide]) .stamp,:host([wide]) .reset{display:block;margin-top:4px}
        :host([wide]) .line small{font-size:13px}
        :host([wide]) .refresh{top:50%;transform:translateY(-50%);right:11px;width:30px;height:30px}
        @container (max-width:480px){:host([wide]) .open{display:block;padding:10px 14px}:host([wide]) .refresh{top:19px}:host([wide]) .metrics{margin-top:6px}}
        @container (max-width:196px){.metrics{gap:8px}.line{display:block}.line small,.line strong{display:block}.top i{display:none}}
        @container (max-width:136px){.metrics{grid-template-columns:1fr;gap:3px}.line{display:flex}.track,.top svg{display:none}.top b{font-size:12px}}
        @media(prefers-reduced-motion:no-preference){.refresh[disabled] svg{animation:agSpin 1.4s linear infinite}@keyframes agSpin{to{transform:rotate(360deg)}}}
      </style>
      <section class="unit" aria-label="Gemini 网页额度">
        <button class="open" aria-label="查看 Gemini 额度" aria-haspopup="dialog">
          <div><span class="top">${gemSpark}<b>Gemini 额度</b><i hidden></i></span><span class="stamp"></span></div>
          <span class="metrics" hidden>
            <span class="current"><span class="line"><small>当前剩余</small><strong></strong></span><span class="track"><span class="fill"></span></span><span class="reset"></span></span>
            <span class="week"><span class="line"><small>本周剩余</small><strong></strong></span><span class="track"><span class="fill"></span></span><span class="reset"></span></span>
          </span>
          <span class="hint" role="status"></span>
        </button>
        <button class="refresh" aria-label="刷新 Gemini 额度" title="刷新 Gemini 额度">${refreshIcon}</button>
      </section>`;
      const get=sel=>root.querySelector(sel);
      const open=get('.open'),refresh=get('.refresh');
      open.onclick=e=>{e.preventDefault();e.stopPropagation();showDetails()};
      refresh.onclick=e=>{e.preventDefault();e.stopPropagation();send('usage-refresh')};
      root.addEventListener('pointerdown',e=>e.stopPropagation());
      function paint(){
        const {data,status,stamp}=usage;
        const lines=[];
        const label={login:'请先登录 Gemini',loading:'正在读取用量…',error:'连接失败，点击刷新',unknown:'点击查看官方用量',unavailable:'点击查看官方用量'};
        const hint=get('.hint'),tier=get('i'),stale=data&&status!=='ready'&&status!=='loading';
        const time=stamp?new Date(stamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}):'';
        get('.metrics').hidden=!data;
        hint.hidden=!!data&&!stale;hint.textContent=stale?'暂未更新 · '+time+' 的读数':data?'':label[status]||'查看用量详情';
        get('.stamp').textContent=time?'网页版 · '+time+' 更新':'Gemini 网页版';
        tier.hidden=!data?.tier;tier.textContent=data?.tier||'';
        refresh.disabled=status==='loading';
        for(const key of ['current','week']){
          const part=data?.[key],val=part?.remaining,n=get('.'+key);
          n.querySelector('strong').textContent=Number.isFinite(val)?val+'%':'—';
          n.querySelector('.fill').style.width=(val||0)+'%';
          n.classList.toggle('low',Number.isFinite(val)&&val<15);
          const reset=part?.reset?part.reset+' 重置':'';
          n.querySelector('.reset').textContent=reset||'';
          if(part)lines.push((key==='week'?'本周':'当前')+'剩余 '+val+'%'+(reset?' · '+reset:''));
        }
        open.title=['Gemini 网页版',...lines,time?time+' 更新':'','点击查看官方用量'].filter(Boolean).join('\n');
      }
      paint();
      return {el,paint};
    }
    const railCard=buildCard(false);
    recent.appendChild(railCard.el);
    function alignDetails(){
      if(!usageDialog.open)return;
      const {x,y,width,height}=usageArea.getBoundingClientRect();
      const key=[x,y,width,height].join('/');
      if(lastDetail!==key){lastDetail=key;send('usage-show',{x,y,width,height})}
    }
    function showDetails(){
      if(usageDialog.open)return;
      dismiss();dismissContext();
      usageHint.textContent='正在打开 Gemini 官方用量页…';
      usageDialog.showModal();lastDetail='';alignDetails();
      $('#exitUsage').focus({preventScroll:true});
    }
    function exitDetails(){
      if(!usageDialog.open)return;
      usageDialog.close();send('usage-close');
    }
    $('#exitUsage').onclick=exitDetails;
    $('#reloadUsage').onclick=()=>send('usage-refresh');
    usageDialog.addEventListener('cancel',e=>{e.preventDefault();exitDetails()});
    usageDialog.addEventListener('close',()=>{if(!usageDialog.open)lastDetail=''});
    usageDialog.addEventListener('click',e=>{if(e.target===usageDialog&&e.composedPath()[0]===usageDialog)exitDetails()});
    new ResizeObserver(alignDetails).observe(usageArea);
    ipc.on('ag-rail:close-usage',()=>{if(usageDialog.open)usageDialog.close()});
    ipc.on('ag-rail:usage',(_e,v)=>{
      usage=v;railCard.paint();accountsCard?.paint();
      usageHint.textContent=v.status==='login'?'请在 Gemini 中登录后再试。':v.status==='error'||v.status==='unavailable'?'暂时无法打开用量页，请点击上方刷新。':'正在打开 Gemini 官方用量页…';
    });
