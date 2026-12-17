using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Reflection;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using D=System.Collections.Generic.Dictionary<string, object>;

// Keep the complete incoming archive. Only the sidebar assets and the small,
// independently checked window and update entry points receive new offsets.
internal sealed class Archive {
    public const string Original="df6eb71f35258daccc8f5e9000c718b82bea4fb667b852edfc50ccb1efbb62a1";
    public const string Installed="5d10847656df248fb2a7757c00e371a4812962d29b1c0259a613824d4ff97907";
    public const string MouseFix="f0b5c5e2ce37c9c0c26a211ce711d3f32f683aec6435ec15bf405f213d20a88f";
    public const string Previous="048d23000e0b2f5165d1cfb12bc7f5c143739ca94ea30173b3c36cccd04c19b1";
    public static string Hash(byte[] bytes){
        using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
    }
    static readonly UTF8Encoding Utf8=new UTF8Encoding(false,true);
    static JavaScriptSerializer Serializer(){return new JavaScriptSerializer{MaxJsonLength=8388608,RecursionLimit=160};}
    readonly D tree;
    readonly int start;
    internal readonly byte[] Bytes;
    public readonly string Version,Fingerprint;
    public readonly bool Present,Sidebar,Usage,Recovery;
    public Archive(byte[] data){
        if(data==null||data.Length<32||data.Length>200*1024*1024||BitConverter.ToInt32(data,0)!=4)throw new InvalidDataException("应用资源格式不匹配。");
        int length=BitConverter.ToInt32(data,12);
        start=checked(8+BitConverter.ToInt32(data,4));
        if(length<2||length>8388608||start>data.Length||start!=16+(length+3)/4*4||BitConverter.ToInt32(data,8)!=start-12)throw new InvalidDataException("应用资源头校验失败。");
        Bytes=data;Fingerprint=Hash(data);
        tree=Serializer().Deserialize<D>(Utf8.GetString(data,16,length));
        var pkg=Serializer().Deserialize<D>(Text("package.json"));
        Version=(string)pkg["version"];System.Version parsed;
        if((string)pkg["name"]!="antigravity" || (string)pkg["main"]!="dist/main.js" ||
            !System.Version.TryParse(Version,out parsed)||parsed.Major!=2||parsed.Minor<40)
            throw new Exception("无法确认 Antigravity 的版本。应用保持原样。");
        Present=Has("dist/ag-inline");Sidebar=Has("dist/ag-inline/gemini.js");
        Usage=Sidebar&&Has("dist/ag-inline/usage.js");
        Recovery=Usage&&Has("dist/ag-inline/restart.js")&&Text("dist/updater.js").Contains("./ag-inline/restart.js");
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
    public bool Has(string key){return Node(key)!=null;}
    public IEnumerable<string> FilesUnder(string key){
        foreach(var kv in (D)Node(key)["files"]){
            var next=key+"/"+kv.Key;
            if(((D)kv.Value).ContainsKey("files")){
                foreach(var child in FilesUnder(next))yield return child;
            }else yield return next;
        }
    }
    public byte[] Get(string key){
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
    public string Text(string name){return Utf8.GetString(Get(name));}
    static byte[] Resource(string name){
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
    }
    static D Append(MemoryStream bin,byte[] b){
        string sha=Hash(b),pos=bin.Length.ToString(System.Globalization.CultureInfo.InvariantCulture);
        const int blockSize=4194304;
        List<string> blocks=new List<string>();
        for(int i=0;i<b.Length;i+=blockSize){
            int len=Math.Min(b.Length-i,blockSize);
            if(len==b.Length)blocks.Add(sha);
            else{var block=new byte[len];Buffer.BlockCopy(b,i,block,0,len);blocks.Add(Hash(block));}
        }
        bin.Write(b,0,b.Length);
        return new D{{"size",b.Length},{"offset",pos},{"integrity",new D{{"algorithm","SHA256"},{"hash",sha},{"blockSize",blockSize},{"blocks",blocks.ToArray()}}}};
    }
    internal Archive With(Dictionary<string,byte[]> changes){
        var json=Serializer();var header=json.Deserialize<D>(Utf8.GetString(Bytes,16,BitConverter.ToInt32(Bytes,12)));
        using(var bin=new MemoryStream()){
            bin.Write(Bytes,start,Bytes.Length-start);
            foreach(var entry in changes){
                var parts=entry.Key.Split('/');D files=(D)header["files"];
                for(int i=0;i<parts.Length-1;i++){
                    if(!files.ContainsKey(parts[i]))files[parts[i]]=new D{{"files",new D()}};
                    files=(D)((D)files[parts[i]])["files"];
                }
                files[parts.Last()]=Append(bin,entry.Value);
            }
            byte[] raw=Utf8.GetBytes(json.Serialize(header));int pos=16+((raw.Length+3)/4)*4;
            using(var output=new MemoryStream())
            using(var writer=new BinaryWriter(output)){
                writer.Write(4);writer.Write(pos-8);writer.Write(pos-12);writer.Write(raw.Length);writer.Write(raw);
                while(output.Length<pos)writer.Write((byte)0);
                bin.WriteTo(output);writer.Flush();
                var result=new Archive(output.ToArray());
                if(result.Version!=Version)throw new Exception("版本校验失败。");
                foreach(var entry in changes)if(!result.Get(entry.Key).SequenceEqual(entry.Value))throw new Exception("写入校验失败 "+entry.Key);
                return result;
            }
        }
    }
    public static int Unique(string src,string token){
        int i=src.IndexOf(token,StringComparison.Ordinal);
        if(i<0||i!=src.LastIndexOf(token,StringComparison.Ordinal))throw new InvalidDataException("宿主入口已发生变化。保留现有版本。");
        return i;
    }
    string Window(){
        string src=Text("dist/utils.js");
        const string begin="function createWindow(url, storageManager, options) {";
        const string anchor="    void loadHubWindowUrl(win, url, { skipBootstrapMint });";
        int from=Unique(src,begin),at=Unique(src,anchor);
        int end=src.IndexOf("    return win;",at,StringComparison.Ordinal);
        if(at<=from||end<=at||end-at>1800||src.Contains("ag-inline/"))throw new Exception("窗口代码已变化。");
        var section=src.Substring(from,at-from);
        Unique(section,"const isSshWindow =");Unique(section,"const hubContents = getHubWebContents(win);");
        Unique(section,"const skipBootstrapMint = Boolean(options?.partition || options?.navigationPolicy);");
        return src.Insert(at,Utf8.GetString(Resource("hook.txt")).TrimEnd()+"\n");
    }
    string UpdateEntry(){
        string src=Text("dist/updater.js");
        const string match="            electron_updater_1.autoUpdater.quitAndInstall(isSilent, true);";
        int startAt=Unique(src,"async function quitAndInstall(isSilent = false) {");
        int pos=Unique(src,match);
        if(pos<=startAt||pos-startAt>5000||src.Contains("ag-inline/restart"))throw new Exception("版本更新流程已变化。");
        string branch=src.Substring(startAt,pos-startAt);
        Unique(branch,"if (process.platform === 'win32' && updater.installerPath)");
        Unique(branch,"const updater = electron_updater_1.autoUpdater;");
        Unique(branch,"await killLanguageServer();");
        if(!src.Substring(pos).TrimStart().StartsWith(match.Trim(),StringComparison.Ordinal)||
           !src.Substring(pos+match.Length).TrimStart().StartsWith("launched = Boolean(updater.quitAndInstallCalled);",StringComparison.Ordinal))
            throw new Exception("版本更新流程已变化。");
        const string baseKey="node_modules/electron-updater/out/";
        string b=Text(baseKey+"BaseUpdater.js"),ns=Text(baseKey+"NsisUpdater.js");
        Unique(b,"this.install(isSilent, isSilent ? isForceRunAfter : this.autoRunAppAfterInstall)");
        Unique(ns,"if (options.isSilent)");Unique(ns,"args.push(\"/S\")");
        Unique(ns,"if (options.isForceRunAfter)");Unique(ns,"args.push(\"--force-run\")");
        return src.Remove(pos,match.Length).Insert(pos,"            "+Utf8.GetString(Resource("update-hook.txt")).Trim());
    }
    public Archive Integrate(string toolDigest){
        if(Present)throw new Exception("已有切换按钮。");
        byte[] preload=Get("dist/preload.js");
        if(Utf8.GetString(preload).Contains("ag-rail:attach"))throw new Exception("检测到其他版本的切换按钮。");
        var changes=new Dictionary<string,byte[]>();
        changes["dist/utils.js"]=Utf8.GetBytes(Window());
        changes["dist/preload.js"]=preload.Concat(new byte[]{10}).Concat(Resource("hub.js")).ToArray();
        foreach(string name in new[]{"inline.js","gemini.js","palette.js","pet.js","usage.js","surfaces.js"})
            changes["dist/ag-inline/"+name]=Resource(name);
        changes["dist/updater.js"]=Utf8.GetBytes(UpdateEntry());
        changes["dist/ag-inline/restart.js"]=Utf8.GetBytes(Utf8.GetString(Resource("restart.js")).Replace("__RECOVERY_SHA256__",toolDigest));
        var result=With(changes);
        if(!result.Recovery)throw new Exception("恢复组件校验失败。");
        return result;
    }
}
