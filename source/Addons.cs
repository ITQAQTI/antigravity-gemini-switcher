using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;

internal static partial class Manager {
    // Use only the two verified, owner-installed local archives. The manager
    // carries no copy of third-party assets or old-version application code.
    const string PluginSeed="1152286d73c04807d682021530b221d4b3bdf9e0c3a9ccbf1584aa177a5f4fcf";
    const string PlainSeed="83737eca125ff38853069fff098713b1079af46e6163fe8a8892bd3b6065bbbf";
    static Archive Addons(Archive previous,Archive incoming){
        if(!previous.Has("dist/meter-main.js")||!previous.Has("dist/meter-manifest.json")||
           !previous.Text("dist/preload.js").Contains("GEMINI_NEKO_HUD_BEGIN")||
           incoming.Has("dist/meter-main.js")||incoming.Has("dist/meter-manifest.json"))return incoming;
        try{
            if(Archive.Hash(incoming.Get("dist/preload.js"))!="9ebaff9404e0fb0f701f168997636849d473692326c1ba31e893a661e8566c77"||
               Archive.Hash(incoming.Get("dist/main.js"))!="ed9af603bbb848990bf43347ad01d7438895bccfa8a1217aa2d4c6b06f28ba6f"||
               Archive.Hash(incoming.Get("dist/utils.js"))!="af9d406df9a4499160697376501cfda83c50a2d5167ab42e4a6f50b4c93ddcc3"){
                Log("新版插件接口尚未验证，保留现有资源，仅尝试加回按钮。");return incoming;
            }
            var plain=Archive.Load(Path.Combine(BaseDir,"2.40.1-83737ECA","before.asar"));
            var plugins=Archive.Load(Path.Combine(BaseDir,Archive.Previous,"before.asar"));
            if(plain.Fingerprint!=PlainSeed||plugins.Fingerprint!=PluginSeed)throw new InvalidDataException("原始插件备份不匹配。");
            var changes=new Dictionary<string,byte[]>();
            foreach(string k in plugins.FilesUnder("dist")){
                if(plain.Has(k))continue;
                if(incoming.Has(k)||!previous.Has(k))throw new InvalidDataException("插件组件已变更。");
                byte[] raw=plugins.Get(k);
                if(k=="dist/meter-manifest.json"){
                    const string v="\"hostVersion\": \"2.40.1\"";
                    string manifest=Encoding.UTF8.GetString(raw);
                    Archive.Unique(manifest,v);
                    raw=Encoding.UTF8.GetBytes(manifest.Replace(v,"\"hostVersion\": \""+incoming.Version+"\""));
                }else if(!previous.Get(k).SequenceEqual(raw)){
                    throw new InvalidDataException("用户已更换插件版本。");
                }
                changes[k]=raw;
            }
            foreach(var k in new[]{"dist/main.js","dist/preload.js"}){
                var prefix=plain.Get(k);var full=plugins.Get(k);
                if(!full.Take(prefix.Length).SequenceEqual(prefix))throw new InvalidDataException("无法分离插件入口。");
                var extra=full.Skip(prefix.Length).ToArray();
                if(!previous.Text(k).Contains(Encoding.UTF8.GetString(extra)))throw new InvalidDataException("原插件入口已变化。");
                changes[k]=incoming.Get(k).Concat(extra).ToArray();
            }
            var utils=plugins.Text("dist/utils.js");
            if(ApplyMeter(plain.Text("dist/utils.js"),utils)!=utils)throw new InvalidDataException("插件差异校验失败。");
            changes["dist/utils.js"]=Encoding.UTF8.GetBytes(ApplyMeter(incoming.Text("dist/utils.js"),utils));
            var next=incoming.With(changes);
            Log("校验通过，已准备当前用户的汉化、猫娘和额度插件。");
            return next;
        }catch(Exception e){
            Log("插件未迁移，仍尝试恢复 Gemini。"+e.GetType().Name);return incoming;
        }
    }
    static string ApplyMeter(string text,string template){
        string[] sample=template.Split('\n');
        var updated=text.Split('\n').ToList();
        Action<string,int,int> insert=(marker,take,skip)=>{
            int i=Array.IndexOf(sample,marker),j=updated.IndexOf(marker);
            if(i<0||j<0||i!=Array.LastIndexOf(sample,marker)||j!=updated.LastIndexOf(marker))
                throw new InvalidDataException("插件插入点不唯一。");
            if(skip>0){
                if(!updated[j+1].TrimStart().StartsWith("createWindow(",StringComparison.Ordinal))
                    throw new InvalidDataException("窗口调用不匹配。");
                updated.RemoveRange(j+1,skip);
            }
            updated.InsertRange(j+1,sample.Skip(i+1).Take(take));
        };
        insert("\"use strict\";",1,0);
        insert("async function invokeWindowLoadUrl(win, url) {",1,0);
        insert("function createWindow(url, storageManager, options) {",1,0);
        insert("        titleBarStyle: 'hidden',",1,0);
        insert("    const skipBootstrapMint = Boolean(options?.partition || options?.navigationPolicy);",3,0);
        insert("        wins[0].focus();",1,0);
        insert("    else if (port > 0) {",2,1);
        insert("function setupNodeWrapper(env) {",1,0);
        return string.Join("\n",updated);
    }
}
