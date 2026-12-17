using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using D=System.Collections.Generic.Dictionary<string, object>;

// Read-only inspection of the installed Electron package. The companion
// never repacks or writes these bytes, including on upgrades or uninstall.
internal sealed class Archive {
    public static string Hash(byte[] bytes){
        using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
    }
    static readonly UTF8Encoding Utf8=new UTF8Encoding(false,true);
    static JavaScriptSerializer Serializer(){return new JavaScriptSerializer{MaxJsonLength=8388608,RecursionLimit=160};}
    readonly D tree;
    readonly int start;
    readonly byte[] Bytes;
    public readonly string Version,Fingerprint;
    public readonly bool Present,InteractiveUpdate;
    Archive(byte[] data){
        if(data==null||data.Length<32||data.Length>200*1024*1024||BitConverter.ToInt32(data,0)!=4)throw new InvalidDataException("应用资源格式不匹配。");
        int length=BitConverter.ToInt32(data,12);
        start=checked(8+BitConverter.ToInt32(data,4));
        if(length<2||length>8388608||start>data.Length||start!=16+(length+3)/4*4||BitConverter.ToInt32(data,8)!=start-12)throw new InvalidDataException("应用资源头校验失败。");
        Bytes=data;Fingerprint=Hash(data);
        tree=Serializer().Deserialize<D>(Utf8.GetString(data,16,length));
        var pkg=Serializer().Deserialize<D>(Text("package.json"));
        Version=(string)pkg["version"];System.Version parsed;
        if((string)pkg["name"]!="antigravity" || (string)pkg["main"]!="dist/main.js" ||
            (pkg.ContainsKey("type")&&(string)pkg["type"]!="commonjs") ||
            !System.Version.TryParse(Version,out parsed)||parsed.Major!=2||parsed.Minor<40)
            throw new Exception("无法确认 Antigravity 的版本。应用保持原样。");
        string host=Text("dist/utils.js");
        if(!Has("dist/main.js") || !Has("dist/preload.js") ||
            !host.Contains("exports.getLocalHubWindows") || !host.Contains("exports.getHubWebContents"))
            throw new InvalidDataException("未找到本地工作区接口，请检查 Antigravity 版本。");
        const string updater="node_modules/electron-updater/out/";
        InteractiveUpdate=Has("dist/updater.js")&&Has(updater+"BaseUpdater.js")&&Has(updater+"NsisUpdater.js")&&
            Text("dist/updater.js").Contains("autoUpdater.quitAndInstall(isSilent, true)")&&
            Text(updater+"BaseUpdater.js").Contains("this.install(isSilent, isSilent ? isForceRunAfter : this.autoRunAppAfterInstall)")&&
            Text(updater+"NsisUpdater.js").Contains("if (options.isForceRunAfter)");
        Present=Has("dist/ag-inline");
        if(Present) {
            // These are only our published 2.x modules. Never override an
            // unknown integration. Nothing in the client is uninstalled.
            string panel=Text("dist/ag-inline/inline.js").Replace("\r\n","\n");
            string restart=Text("dist/ag-inline/restart.js").Replace("\r\n","\n");
            restart=System.Text.RegularExpressions.Regex.Replace(restart,@"helperDigest='[0-9a-f]{64}'",
                "helperDigest='__RECOVERY_SHA256__'");
            if(Hash(Utf8.GetBytes(panel))!="6c5d5837c8c40624a85928e08146a8237b663b0db802f8731cada3eb218252c9" ||
               Hash(Utf8.GetBytes(restart))!="587dd9349de3756b9a980b50851b066079506b9456b0c0f590ae5e40aeb3bd1f")
                throw new InvalidDataException("无法确认旧版按钮的来源，请先用原工具处理。");
        }
        // Only metadata is needed for the rest of the client session.
        Bytes=null;
        tree=null;
    }
    public static Archive Load(string file){
        long n=new FileInfo(file).Length;
        if(n<32||n>200*1024*1024)throw new InvalidDataException("应用资源未就绪。");
        return new Archive(File.ReadAllBytes(file));
    }
    D Node(string key){
        D e=tree;
        foreach(var part in key.Split('/')){
            object raw,item;
            if(!e.TryGetValue("files",out raw)||!((D)raw).TryGetValue(part,out item))return null;
            e=(D)item;
        }
        return e;
    }
    bool Has(string key){return Node(key)!=null;}
    byte[] Get(string key){
        D e=Node(key);
        if(e==null||!e.ContainsKey("offset"))throw new InvalidDataException("资源不完整 "+key);
        int n=Convert.ToInt32(e["size"]),pos=checked(start+Convert.ToInt32(e["offset"]));
        if(pos<start||n<0||n>Bytes.Length-pos)throw new InvalidDataException("资源边界不正确。");
        var bytes=new byte[n];Buffer.BlockCopy(Bytes,pos,bytes,0,n);
        object integrity;
        if(e.TryGetValue("integrity",out integrity)&&((D)integrity).ContainsKey("hash")&&(string)((D)integrity)["hash"]!=Hash(bytes))
            throw new InvalidDataException("资源完整性检查失败 "+key);
        return bytes;
    }
    string Text(string name){return Utf8.GetString(Get(name));}
}
