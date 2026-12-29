using System;
using System.IO;
using System.Net;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading;
class Launcher {
 const string url="http://127.0.0.1:37654/";
 static bool Running(){
  try{
   var r=WebRequest.Create(url+"alive");r.Proxy=null;r.Timeout=750;
   using(var res=r.GetResponse())using(var sr=new StreamReader(res.GetResponseStream()))return sr.ReadToEnd()=="ZhijiBeta4141";
  }catch{return false;}
 }
 [STAThread]static int Main(string[] args){
  try{
   var dir=AppDomain.CurrentDomain.BaseDirectory;
   if(!Running()){
    var start=new ProcessStartInfo(Path.Combine(dir,"node.exe"),"server.cjs"){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true};
    start.EnvironmentVariables.Remove("NODE_OPTIONS");
    using(var proc=Process.Start(start)){
     for(int n=0;n<60&&!Running()&&!proc.HasExited;n++)Thread.Sleep(120);
     if(!Running())throw new Exception("本地服务未启动。请检查端口 37654 是否被占用、磁盘空间是否充足。");
    }
   }
   if(args.Length>0&&args[0]=="--check")return 0;
   foreach(string basePath in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)}){
    string exe=Path.Combine(basePath,@"Microsoft\Edge\Application\msedge.exe");
    if(File.Exists(exe)){Process.Start(exe,"--app="+url);return 0;}
   }
   Process.Start(url);return 0;
  }catch(Exception e){if(args.Length==0)MessageBox.Show(e.Message,"智迹全球版");return 1;}
 }
}

