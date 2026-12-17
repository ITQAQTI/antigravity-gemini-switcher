'use strict';
// Only the official usage document, in a separate view of the existing Gemini partition.
(()=>{
  if(window.top!==window||location.origin!=='https://gemini.google.com'||
    !/^\/(?:u\/\d+\/)?usage\/?$/.test(location.pathname))return;
  const {ipcRenderer}=require('electron');
  const compact=s=>(s||'').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
  const getText=el=>compact(el?.innerText||el?.textContent);
  let queued=0,last='';
  function windowData(text){
    const used=text.match(/(?:已使用|已用|已使用了|used)\s*(\d{1,3}(?:[.,]\d+)?)\s*[%％]/i)||
      text.match(/(\d{1,3}(?:[.,]\d+)?)\s*[%％]\s*(?:used|已使用)/i);
    const left=text.match(/(?:还剩|剩余|剩餘)\s*(\d{1,3}(?:[.,]\d+)?)\s*[%％]/)||
      text.match(/(\d{1,3}(?:[.,]\d+)?)\s*[%％]\s*(?:remaining|left|剩餘|剩余)/i);
    if(!used&&!left)return null;
    const v=Number((used||left)[1].replace(',','.'));
    if(!Number.isFinite(v)||v<0||v>100)return null;
    const reset=text.match(/(?:重置(?:时间|時間|于|於)?|刷新时间|重設(?:時間)?|resets?(?:\s+(?:at|on|in))?)\s*[：:]?\s*([^\n]{1,56})/i);
    let date=compact(reset?.[1]?.split(/已使用|已用|剩余|剩餘|还剩|\d{1,3}(?:[.,]\d+)?\s*[%％]/)[0]);
    date=date.replace(/(\d{1,2}日)(\d{1,2}:)/,'$1 $2').replace(/(\d{1,2})月\s*(\d{1,2})日/,'$1 月 $2 日');
    if(!/^[0-9零一二三四五六七八九十周星期天今明后後年月日时分秒上午下午小鐘钟點点於個再過 :：.,/A-Za-z-]{1,48}$/.test(date))date='';
    return {remaining:Math.round((used?100-v:v)*100)/100,reset:date};
  }
  function extract(){
    queued=0;
    if(!document.body||!/^\/(?:u\/\d+\/)?usage\/?$/.test(location.pathname))return;
    let current=null,week=null,tier='';
    const area=document.querySelector('[aria-label="用量周期"],[aria-label="用量週期"],[aria-label*="usage period" i],main,[role=main]')||document.body;
    const rows=Array.from(area.querySelectorAll('li,[role=listitem]'));
    for(const el of rows){
      const text=getText(el)||compact(el.getAttribute('aria-label'));
      if(text.length>450)continue;
      if(/当前用量|目前用量|本次用量|当前周期|目前使用量|工作階段|current (?:usage|session|period)|5.hour|5\s*小时/i.test(text))
        current=current||windowData(text);
      else if(/每周限额|每週|周用量|本周|一周|7\s*天|weekly/i.test(text))
        week=week||windowData(text);
    }
    if(!current&&!week)return;
    const labels=document.querySelectorAll('h1,[role=heading],h1+*,header span,main span,[role=main] span');
    for(const l of labels){
      const s=compact(l.textContent);
      const m=s.match(/^(?:(?:用量限额|用量限制|使用限制|Usage limits?)\s*)?(?:Google AI )?(Pro|Ultra|Plus|Free)$/i);
      if(m&&l.getClientRects().length){tier=m[1].toUpperCase();break}
    }
    const value={current,week,tier};
    const sig=JSON.stringify(value);
    if(sig!==last){last=sig;ipcRenderer.send('ag-rail:reading',value)}
  }
  function mount(){
    const obs=new MutationObserver(()=>{if(!queued)queued=setTimeout(extract,160)});
    obs.observe(document.body,{subtree:true,childList:true,characterData:true});
    extract();
    for(const n of [400,1300,3600,8100])setTimeout(extract,n);
    addEventListener('pagehide',()=>obs.disconnect(),{once:true});
  }
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
