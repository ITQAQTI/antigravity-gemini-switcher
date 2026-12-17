    // Prefer the explicit app theme. For automatic themes use the real
    // sidebar surface, then the OS preference if the surface is transparent.
    const scheme=matchMedia('(prefers-color-scheme: dark)');
    let lastTheme='',observedSide=null;
    const themeWatch=new MutationObserver(schedule);
    const watched={attributes:true,attributeFilter:['class','style','data-theme','data-color-mode']};
    function readSurface(side){
      const root=document.documentElement,body=document.body;
      if(observedSide!==side){
        observedSide=side;
        themeWatch.disconnect();
        for(const el of [root,body,side])themeWatch.observe(el,watched);
      }
      let value='',color='',surface='';
      for(const el of [body,root]){
        if(el.matches('.theme-light,.light,[data-theme="light"],[data-color-mode="light"]'))value='light';
        else if(el.matches('.theme-dark,.dark,[data-theme="dark"],[data-color-mode="dark"]'))value='dark';
        if(value)break;
      }
      for(let el=side;el;el=el.parentElement){
        const bg=getComputedStyle(el).backgroundColor;
        const rgb=bg.match(/[\d.]+/g)?.map(Number);
        if(!/^rgba?\(/.test(bg)||!rgb||rgb.length<3||(rgb.length>3&&rgb[3]<.97))continue;
        color=bg;
        surface=rgb[0]*.25+rgb[1]*.65+rgb[2]*.1>150?'light':'dark';
        break;
      }
      value=value||surface||(scheme.matches?'dark':'light');
      const bg=surface===value?color:value==='light'?'#fafafa':'#111114';
      if(layer.style.getPropertyValue('--bg')!==bg)layer.style.setProperty('--bg',bg);
      if(lastTheme===value)return;
      lastTheme=value;
      layer.toggleAttribute('data-light',value==='light');
      railCard.el.toggleAttribute('light',value==='light');
      send('appearance',value);
    }
    scheme.addEventListener('change',schedule);
    function stopAppearance(){
      themeWatch.disconnect();
      scheme.removeEventListener('change',schedule);
    }
