    const layer=document.createElement('div');
    layer.id='ag-inline-side-switch';
    layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:24;display:block;overflow:visible;user-select:none';
    const shadow=layer.attachShadow({mode:'closed'});
    const menuDown='<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';
    const tick='<svg width="14" height="15" viewBox="0 0 15 16" aria-hidden="true"><path d="M1.5 8.7l4.2 4L13.5 2.5"/></svg>';
    const magnifier='<svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.4" cy="8.4" r="6.2"/><path d="m13 13 4.5 4.5"/></svg>';
    const cross='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M3 13 13 3"/></svg>';
    const dots='<svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 9h.1M9 9h.1M14 9h.1" style="stroke-width:2.25"/></svg>';
    const actionIcon=d=>'<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="'+d+'"/></svg>';
    const pinIcon=actionIcon('M11 2l7 7m-6-6L7.8 7.2l-3.5.6-1 1 8 8 1-1 .6-3.5L17 8M7.4 12.7L2 18');
    shadow.innerHTML= `<style>
      :host{--bg:#111114;--fg:#e8e8eb;--primary:#fafafa;--muted:#a1a2aa;--hover:#27282c;--panel:#2b2c2e;--hot:#3b3c3f;--line:#393a3c;--focus:#a9c7ff;--sub:#b2b3b9}
      :host([data-light]){--fg:#35363b;--primary:#161719;--muted:#63646b;--hover:#0000000b;--panel:#fafafa;--hot:#ebebed;--line:#dadbdf;--focus:#2156a0;--sub:#676971}
      *{box-sizing:border-box;font:14px/1.4 "Segoe UI","Microsoft YaHei UI",sans-serif;letter-spacing:normal;color:var(--fg);text-align:left}
      [hidden]{display:none!important}
      svg{display:block;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
      button,input{font:inherit;background:none;border:0;margin:0;padding:0;outline:none;min-width:0}
      button{display:flex;align-items:center;-webkit-app-region:no-drag;app-region:no-drag;cursor:pointer;pointer-events:auto;border-radius:7px;text-align:left}
      button:hover{background:var(--hover)}
      button:focus-visible,input:focus-visible{outline:1.5px solid var(--focus);outline-offset:-2px}
      #picker,#recent{position:absolute;left:0;top:0;pointer-events:none}
      #picker{z-index:3}
      #title{gap:9px;max-width:100%;height:32px;padding:0 8px 1px;border-radius:8px}
      #title span{font-size:18px;font-weight:600;letter-spacing:-.35px;white-space:nowrap;color:var(--primary);text-overflow:ellipsis;overflow:hidden}
      #title svg{color:var(--muted);margin-top:3px}
      #title[aria-expanded=true]{background:var(--hover)}
      #options{position:absolute;left:0;top:37px;padding:5px;border:1px solid var(--line);background:var(--panel);border-radius:15px;width:100%;box-shadow:0 4px 12px #0003;pointer-events:auto;z-index:4}
      #options button{width:100%;height:55px;justify-content:space-between;padding:0 11px 0 9px;border-radius:10px}
      #options button:hover,#options button:focus-visible{background:var(--hot)}
      #options button[aria-checked=false] svg{visibility:hidden}
      #options strong{display:block;color:var(--primary);font-weight:600;font-size:14px}
      #options small{display:block;color:var(--sub);font-size:12px;margin-top:1px}
      #recent{pointer-events:auto;background:var(--bg);z-index:1;display:flex;flex-direction:column;overflow:hidden;padding:6px 0;overscroll-behavior:contain}
      .row{display:flex;align-items:center;width:100%;min-height:31px;justify-content:space-between;padding:0 9px 0 8px}
      #section{height:28px;gap:5px;padding:0 7px;color:var(--muted);font-size:13px;font-weight:500}
      #section svg{color:var(--muted)}
      #section[aria-expanded=false] svg{transform:rotate(-90deg)}
      .icon{width:27px;height:27px;display:grid;place-items:center;color:var(--muted)}
      .icon svg{color:inherit}
      #find input{font-size:13px;color:var(--fg);height:28px;border:1px solid var(--line);border-radius:7px;flex:1;padding:0 8px}
      #find input::placeholder{color:var(--muted)}
      #find{gap:5px;margin:1px 0 4px}
      #scroll{overflow:auto;min-height:0;scrollbar-width:thin;scrollbar-color:transparent transparent;overscroll-behavior:contain;flex:1;padding:0 5px 2px 8px}
      #scroll:hover{scrollbar-color:var(--line) transparent}
      .entry,#more,#status button{height:32px;width:100%;color:var(--fg);margin:1px 0;position:relative;border-radius:7px}
      .entry{display:flex;align-items:center;pointer-events:auto}
      .entry:hover,.entry:focus-within,.entry:has([aria-current=true],.dots[aria-expanded=true]){background:var(--hover);color:var(--primary)}
      .chat,#more,#status button{padding:0 8px}
      .chat{height:100%;flex:1;color:inherit;padding-right:3px;overflow:hidden}
      .chat:hover{background:none}
      .chat span{color:inherit;display:block;min-width:0;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;font-weight:400}
      .dots{flex:0 0 26px;margin-right:3px;height:26px;justify-content:center;color:var(--muted);opacity:0}
      .dots svg{color:inherit}
      .entry:first-child .dots,.entry:has([aria-current=true]) .dots{opacity:.82}
      .entry:hover .dots,.entry:focus-within .dots,.entry .dots[aria-expanded=true]{opacity:1;color:var(--primary)}
      .dots:hover,.dots[aria-expanded=true]{background:var(--hot)}
      @media (hover:none){.entry .dots{opacity:1}}
      #actions,#note{position:absolute;pointer-events:auto;z-index:5;background:var(--panel);border:1px solid var(--line);padding:4px;border-radius:12px;box-shadow:0 4px 16px #0003}
      #actions{width:158px;overflow:auto;overscroll-behavior:contain}
      #actions button{height:34px;padding:0 10px;gap:10px;width:100%;font-size:14px;white-space:nowrap}
      #actions button:hover,#actions button:focus-visible{background:var(--hot)}
      #actions button svg{color:inherit;stroke-width:1.45}
      #actions button[data-action=delete]{color:#ffaaa8}
      :host([data-light]) #actions button[data-action=delete]{color:#b31926}
      #separator{margin:4px 6px;border-top:1px solid color-mix(in srgb,var(--fg) 12%,transparent)}
      #pending,#note{font-size:13px;color:var(--sub);line-height:1.55;padding:8px 10px}
      #note{color:var(--primary);padding:10px 12px}
      #guard{position:fixed;inset:0;pointer-events:auto;z-index:6;cursor:default;background:#0001}
      #guard[data-wait]{background:none;cursor:progress}
      :host([data-blocked]) :is(#options,#actions,#note,#guard){display:none!important}
      #ag-inline-caption{position:fixed;z-index:3;gap:7px;padding:0 7px;white-space:nowrap;max-width:420px;height:28px;font-size:14px;line-height:1.4;font-weight:500}
      #ag-inline-caption span{display:block;overflow:hidden;text-overflow:ellipsis;min-width:0;font:inherit;color:var(--fg)}
      #ag-inline-caption svg:first-child{stroke:none}
      #ag-inline-caption svg:last-child{color:var(--muted);margin-top:1px}
      #ag-inline-caption:disabled{pointer-events:none;cursor:default}
      #ag-inline-caption:disabled svg:last-child{display:none}
      #ag-inline-caption[aria-expanded=true]{background:var(--hover)}
      :host([data-blocked]) #ag-inline-caption{pointer-events:none;visibility:hidden}
      #ag-inline-veil{position:fixed;background:var(--bg);z-index:0;pointer-events:none}
      #usageDialog{position:fixed;inset:0;margin:auto;padding:0;width:min(898px,calc(100vw - 92px));height:min(608px,calc(100vh - 105px));max-width:none;max-height:none;border:1px solid var(--line);border-radius:18px;background:var(--bg);overflow:hidden;pointer-events:auto;box-shadow:0 14px 72px #0005}
      #usageDialog::backdrop{background:#0008}
      #usageHeader{height:50px;display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--line);padding:0 12px 0 18px}
      #usageHeader b{font-size:15px;font-weight:600;flex:1}
      #usageHeader button{width:32px;height:32px;justify-content:center}
      #usageArea{margin:0 2px 2px;display:grid;height:calc(100% - 53px);place-content:center;color:var(--muted);padding:0;text-align:center}
      #usageHint{max-width:335px;line-height:1.65;color:var(--muted);text-align:center}
      #status{padding:8px 8px 2px;font-size:13px;line-height:1.7;color:var(--muted)}
      #status button{color:var(--fg);margin:5px 0 0 -8px;font-size:13px}
      #more{font-size:13px;color:var(--muted)}
      @media(prefers-reduced-motion:no-preference){#options:not([hidden]){animation:reveal .11s ease-out}@keyframes reveal{from{opacity:.25;transform:translateY(-2px)}}}
    </style>
    <div id="ag-inline-veil" aria-hidden="true" hidden></div>
    <button id="ag-inline-caption" type="button" hidden></button>
    <div id="picker" role="group" aria-label="应用切换" hidden>
      <button id="title" type="button" aria-haspopup="menu" aria-controls="options" aria-expanded="false"><span>Antigravity</span>${menuDown}</button>
      <div id="options" role="menu" aria-label="切换模式" hidden>
        <button role="menuitemradio" data-mode="gemini" aria-checked="false"><span><strong>Gemini</strong><small>创作、学习和探索</small></span>${tick}</button>
        <button role="menuitemradio" data-mode="work" aria-checked="true"><span><strong>Antigravity</strong><small>构建、调试和发布</small></span>${tick}</button>
      </div>
    </div>
    <section id="recent" aria-label="Gemini 会话" hidden>
      <div class="row" id="railHeading">
        <button id="section" aria-expanded="true" aria-controls="scroll">最近${menuDown}</button>
        <button id="search" class="icon" aria-label="搜索 Gemini 会话" title="搜索 Gemini 会话">${magnifier}</button>
      </div>
      <div class="row" id="find" hidden><input type="text" id="filter" autocomplete="off" aria-label="筛选 Gemini 会话" placeholder="搜索 Gemini 会话"><button class="icon" id="clear" aria-label="关闭搜索">${cross}</button></div>
      <div id="scroll"><div id="items"></div><div id="status" role="status"></div><button id="more" hidden>展开显示</button></div>
    </section>
    <div id="actions" role="menu" aria-label="管理 Gemini 会话" hidden>
      <div id="pending" role="status">正在打开菜单…</div>
      <button role="menuitem" data-action="rename" hidden>${actionIcon('M3 13.4L13.3 3.1a2.3 2.3 0 0 1 3.3 3.3L6.3 16.7 2 18zM11.7 4.7 15 8M10 17.5h7.5')}重命名</button>
      <button role="menuitem" data-action="pin" hidden>${pinIcon}固定</button>
      <button role="menuitem" data-action="unpin" hidden>${actionIcon('M11 2l7 7m-6-6L9.6 5.4M17 8l-2.4 2.4M5.5 7.5 4 8l-1 1 8 8 1-1 .5-1.5M7.4 12.7L2 18M2 2l16 16')}取消固定</button>
      <div id="separator" role="separator" hidden></div>
      <button role="menuitem" data-action="delete" hidden>${actionIcon('M2 5h16M7 5V3.5A1.5 1.5 0 0 1 8.5 2h3A1.5 1.5 0 0 1 13 3.5V5M4.5 5l.9 11a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9l.9-11M8 8l.3 6.5M12 8l-.3 6.5')}删除</button>
    </div>
    <div id="note" role="status" hidden></div>
    <div id="guard" hidden></div>
    <dialog id="usageDialog" aria-label="Gemini 用量详情">
      <div id="usageHeader"><b>Gemini 用量限额</b><button id="reloadUsage" aria-label="刷新用量详情" title="刷新">${actionIcon('M16.5 7a7 7 0 1 0 .2 5m0-9V7h-4.5')}</button><button id="exitUsage" aria-label="关闭用量详情" title="关闭">${cross}</button></div>
      <div id="usageArea"><div id="usageHint" role="status"></div></div>
    </dialog>`;
    const $=selector=>shadow.querySelector(selector);
    const picker=$('#picker'),title=$('#title'),menu=$('#options'),recent=$('#recent'),scroll=$('#scroll');
    const menuItems=Array.from(menu.querySelectorAll('button'));
    const filter=$('#filter'),items=$('#items'),status=$('#status');
    const actions=$('#actions'),note=$('#note'),guard=$('#guard');
    const choices=Array.from(actions.querySelectorAll('button'));
    let ctx=null,serial=0,noteTimer=0;
    let listSig='',lastSelected='',lastCount=0;
    document.body.appendChild(layer);

    const usageDialog=$('#usageDialog'),usageArea=$('#usageArea'),usageHint=$('#usageHint');
    let usage={status:'loading'},usageVisible=false,accountsCard=null,accountsWrap=null;
    let lastDetail='',lastRead='',lastBlocked=false,petRoot=null,petFrame='',petNumber=0,lastPet='',petProxy=false;
    const gemSpark='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><defs><linearGradient id="spark" x1="0" y1="1" x2=".85" y2="0"><stop stop-color="#ef8496"/><stop offset=".44" stop-color="#ae95ff"/><stop offset="1" stop-color="#71cfff"/></linearGradient></defs><path fill="url(#spark)" d="M12 .6C10.9 7.5 7.5 10.9.6 12c6.9 1.1 10.3 4.5 11.4 11.4C13.1 16.5 16.5 13.1 23.4 12 16.5 10.9 13.1 7.5 12 .6Z"/></svg>';
    const refreshIcon=actionIcon('M16.5 7a7 7 0 1 0 .2 5m0-9V7h-4.5');
