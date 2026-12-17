    function findSidebar(btn){
      if(!btn)return null;
      const split=document.querySelector('[data-testid="sidebar-split"]');
      let best=null;
      for(let el=btn.parentElement;el&&el!==document.body;el=el.parentElement){
        const r=el.getBoundingClientRect();
        if(r.left<32 && r.width>115 && r.width<Math.min(720,innerWidth*.83) && r.height>innerHeight*.66){
          best=el;
          if(r.left<2 && r.top<58)return el;
        }
      }
      if(best)return best;
      return btn.closest('[data-testid="sidebar"],aside,[data-sidebar]')||split?.firstElementChild;
    }
    function nativeNew(){
      const el=document.querySelector('[data-testid="new-conversation-button"]');
      if(el)return el.closest('a,button')||el;
      const links=document.querySelectorAll('a[href="/"],button[aria-label="New Conversation"],button[aria-label="新建会话"]');
      return Array.from(links).find(a=>{
        const r=a.getBoundingClientRect();
        return r.left<42&&r.top<170&&r.width>128&&r.width<680;
      });
    }
    function findPanel(side,sideBox,newBox){
      const row=side.querySelector('[data-testid="conversation-row-sidebar"],a[href^="/c/"]');
      let match=null;
      for(let el=row?.parentElement;el&&el!==side;el=el.parentElement){
        const r=el.getBoundingClientRect();
        if(r.y>newBox.bottom+10&&r.width>sideBox.width*.66&&r.height>75&&r.height<sideBox.height-80){
          match=el;
          if(/auto|scroll/.test(getComputedStyle(el).overflowY))return el;
        }
      }
      if(match)return match;
      const nodes=side.querySelectorAll('div,section,nav');
      for(const el of nodes){
        const r=el.getBoundingClientRect();
        if(r.top<=newBox.bottom+8||r.width<sideBox.width*.75||r.height<78)continue;
        if(/auto|scroll/.test(getComputedStyle(el).overflowY))return el;
      }
      return null;
    }
    function readSurface(node){
      for(let el=node;el;el=el.parentElement){
        const color=getComputedStyle(el).backgroundColor;
        const parts=color.match(/[\d.]+/g)?.map(Number);
        if(parts?.length>=3&&(parts.length===3||parts[3]>.97)){
          layer.style.setProperty('--bg',color);
          layer.toggleAttribute('data-light',parts[0]*.25+parts[1]*.65+parts[2]*.1>150);
          return;
        }
      }
    }
    function revealNative(){
      if(listPanel){
        listPanel.removeAttribute('data-ag-rail-conceal');
        if(listPanel.dataset.agRailInert==='1'){listPanel.inert=false;delete listPanel.dataset.agRailInert}
        listPanel=null;
      }
    }
    const style=document.createElement('style');
    style.textContent='[data-ag-rail-conceal]{visibility:hidden!important;pointer-events:none!important}'+
      '[data-ag-rail-title-off],[data-ag-rail-title-off] *{visibility:hidden!important;pointer-events:none!important}'+
      '#gemini-neko-pet-root[data-rail-mirror]:not(.is-panel-open){visibility:hidden!important;pointer-events:none!important}';
    (document.head||document.documentElement).appendChild(style);
    const overlaySelector=[
      '.settings-modal-container','.settings-modal-backdrop','[data-testid="settings-sidebar"]','.agy-dialog',
      '[role="dialog"]','[role="alertdialog"]','dialog[open]','[aria-modal="true"]',
      '#ag-cm-host-accounts-page','#ag-cm-host-settings-page','#ag-context-insights-page','#ag-profile-home-page',
      '[data-om-fullpage-active="true"]','[data-om-context-insights="true"]','[data-om-profile-home="true"]',
      '[data-testid*="attachment-preview" i]','[data-testid*="image-preview" i]','[data-testid*="lightbox" i]',
      '[data-testid*="media-preview" i]','#gemini-neko-observer-modal','#gemini-neko-daily-modal',
      '#gemini-neko-pet-root.is-panel-open','#ag-sidebar-account-popover-host','#ag-sidebar-quota-portal-host'
    ].join(',');
    const accountPop='ag-sidebar-account-popover-host',quotaPop='ag-sidebar-quota-portal-host';
    const fitted=new Map();
    let extraEdge=0;
    // The account plugin positions a fixed-width menu in its own shadow root.
    // Keep the contents inside the sidebar instead of hiding the guest view.
    function fitFlyouts(left,top){
      extraEdge=0;
      const bounded=active==='gemini'&&!lastBlocked&&!usageDialog.open;
      for(const id of [accountPop,quotaPop]){
        const el=document.getElementById(id);
        const root=el?.shadowRoot;
        let rules=fitted.get(id);
        if(!bounded||!el||!root||rules?.getRootNode()!==root){
          rules?.remove();fitted.delete(id);rules=null;
        }
        if(!bounded||!el||!root)continue;
        const compact=left<202;
        const edge=compact?Math.min(innerWidth-130,Math.max(left,284)):left;
        const width=Math.max(96,Math.floor(edge)-17);
        if(!rules){
          rules=document.createElement('style');root.appendChild(rules);fitted.set(id,rules);
        }
        if(rules.dataset.edge!==String(width)){
          rules.dataset.edge=String(width);
          rules.textContent=':host{max-width:'+width+'px!important}'+
            '#ag-sa-popover,#ag-sa-quota-card,#ag-sa-quota-tooltip{left:8px!important;min-width:0!important;max-width:'+width+'px!important;box-sizing:border-box!important}'+
            '#ag-sa-quota-tooltip{white-space:normal!important;overflow-wrap:anywhere}';
        }
        if(el.hidden)continue;
        if(compact){
          const card=root.querySelector(id===accountPop?'#ag-sa-popover':'#ag-sa-quota-card');
          if(displayed(card))extraEdge=Math.max(extraEdge,Math.ceil(card.getBoundingClientRect().right)+7);
        }
      }
      if(extraEdge>left){
        position(veil,left,top,extraEdge-left,innerHeight-top);
        veil.hidden=false;
      }else veil.hidden=true;
      return Math.max(left,extraEdge);
    }
    ipc.on('ag-rail:guest-focus',()=>{
      if(active!=='gemini'||lastBlocked)return;
      const host=document.getElementById('ag-sidebar-account-host')?.shadowRoot;
      if(!host)return;
      for(const [id,trigger] of [[accountPop,'ag-sa-trigger'],[quotaPop,'ag-sa-quota-ring']]){
        const entry=host.getElementById(trigger);
        if(document.getElementById(id)?.hidden===false&&entry?.getAttribute('aria-expanded')==='true')entry.click();
      }
    });
    function displayed(el){
      if(!el||!el.isConnected||el.hidden||el.closest('[hidden]')||el.getAttribute('data-state')==='closed')return false;
      const r=el.getBoundingClientRect();
      if(r.width<2||r.height<2||r.right<=0||r.bottom<=0||r.x>=innerWidth||r.y>=innerHeight)return false;
      const css=getComputedStyle(el);
      return css.display!=='none'&&css.visibility!=='hidden'&&
        (css.opacity!=='0'||css.pointerEvents!=='none');
    }
    function detectOverlay(){
      for(const node of overlayNodes){
        if(node===layer||node.closest('[data-ag-rail-conceal]'))continue;
        if(node.id===accountPop||node.id===quotaPop){
          if(node.shadowRoot||node.getBoundingClientRect().right<=(sidebar?.getBoundingClientRect().right||0)+1)continue;
        }
        if(displayed(node))return true;
      }
      return false;
    }
    function hostPanels(){
      trackOverlays();
      const blocking=detectOverlay();
      if(blocking!==lastBlocked){
        lastBlocked=blocking;layer.toggleAttribute('data-blocked',blocking);
        if(blocking){dismiss();dismissContext();note.hidden=true}
        send('overlay',blocking);
      }
      const container=document.getElementById('ag-cm-host-accounts-page');
      const account=displayed(container);
      if(account){
        const root=container.shadowRoot||container;
        const host=root.querySelector('#ag-ac-root');
        if(host&&(!accountsCard?.el.isConnected||accountsWrap!==host)){
          accountsCard?.el.remove();accountsCard=buildCard(true);accountsWrap=host;
          const header=host.querySelector('#ag-ac-hero-card');
          if(header)header.after(accountsCard.el);else host.prepend(accountsCard.el);
          accountsCard.el.toggleAttribute('light',layer.hasAttribute('data-light'));
        }
      }
      const visible=account||mode==='gemini';
      if(usageVisible!==visible){usageVisible=visible;send('usage-visible',visible)}
      railCard.el.toggleAttribute('light',layer.hasAttribute('data-light'));
      alignDetails();
    }
    ipc.on('ag-rail:settings',()=>{
      if(lastBlocked||usageDialog.open)return;
      const button=()=>document.getElementById('ag-sidebar-account-popover-host')?.shadowRoot?.getElementById('ag-sa-act-settings')||
        document.querySelector('#ag-sa-act-settings,[data-testid="settings-button"],button[aria-label="Settings"],button[aria-label="设置"]');
      const direct=button();
      if(displayed(direct)){direct.click();return}
      const trigger=document.getElementById('ag-sidebar-account-host')?.shadowRoot?.getElementById('ag-sa-trigger')||
        document.querySelector('#ag-sa-trigger,[data-testid="user-menu-button"]');
      if(!trigger)return;
      trigger.click();
      let tries=0;
      const timer=setInterval(()=>{
        const option=button();
        if(displayed(option)){clearInterval(timer);option.click()}
        else if(++tries>=12)clearInterval(timer);
      },45);
    });
