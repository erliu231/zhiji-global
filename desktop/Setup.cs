using System;
using System.IO;
using System.IO.Compression;
using System.Windows.Forms;
using System.Diagnostics;
using Microsoft.Win32;
using System.Linq;
using System.Threading.Tasks;
using System.Reflection;
class Setup {
 const string title="智迹全球版 4.1 内测";
 const string key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\ZhijiBeta41";
 static string Here=Application.ExecutablePath;
 static bool test=Environment.GetCommandLineArgs().Contains("--sandbox");
 static string folder=test?Path.Combine(Path.GetDirectoryName(Here),"验证安装"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Programs\ZhijiBeta41");
 static string main=Path.Combine(folder,"ZhijiBeta41.exe");
 static string link=Path.Combine(test?Path.GetDirectoryName(Here):Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),title+".lnk");
 static string un=Path.Combine(folder,"Uninstall.exe");
 static string Q(string s){return "\""+s+"\"";}
 static void Shortcut(bool create){
  dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  dynamic l=shell.CreateShortcut(link);
  if(create){
   if(File.Exists(link)&&l.TargetPath!=main)throw new IOException("桌面已有同名快捷方式，请先重命名。");
   l.TargetPath=main;l.WorkingDirectory=folder;l.Save();
  }else if(File.Exists(link)&&l.TargetPath==main)File.Delete(link);
 }
 static void Remove(){
  if(!File.Exists(Path.Combine(folder,"installed.txt")))throw new IOException("未找到安装清单。");
  var files=File.ReadAllLines(Path.Combine(folder,"installed.txt"));
  string flag=Path.Combine(folder,"closing.flag"); File.WriteAllText(flag,""); System.Threading.Thread.Sleep(1500); File.Delete(flag); foreach(string f in files){
   string path=Path.GetFullPath(Path.Combine(folder,f));
   if(!path.StartsWith(folder+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException("安装清单异常");
   File.Delete(path);
  }
  Shortcut(false);
  if(!test)Registry.CurrentUser.DeleteSubKeyTree(key,false);
  File.Delete(Path.Combine(folder,"installed.txt"));
  foreach(string dir in files.Select(x=>Path.GetDirectoryName(Path.Combine(folder,x))).Distinct().OrderByDescending(x=>x.Length)){
   string d=dir;
   while(d!=folder&&Directory.Exists(d)&&!Directory.EnumerateFileSystemEntries(d).Any()){Directory.Delete(d);d=Path.GetDirectoryName(d);}
  }
  if(Directory.Exists(folder)&&!Directory.EnumerateFileSystemEntries(folder).Any())Directory.Delete(folder);
 }
 static void Install(IProgress<int> p){
  if(Directory.Exists(folder)&&Directory.EnumerateFileSystemEntries(folder).Any())throw new IOException("请先退出并卸载已有版本，或移走安装目录中已有的文件。\n"+folder);
  Directory.CreateDirectory(folder);
  using(var input=File.OpenRead(Here)){
   input.Position=input.Length-8;
   long start=new BinaryReader(input).ReadInt64();
   using(var zip=new ZipArchive(new Slice(input,start),ZipArchiveMode.Read)){
    long total=zip.Entries.Sum(e=>e.Length),done=0;
    if(new DriveInfo(Path.GetPathRoot(folder)).AvailableFreeSpace<total+20000000)throw new IOException("磁盘空间不足，请预留 160 MB。");
    File.WriteAllLines(Path.Combine(folder,"installed.txt"),zip.Entries.Select(e=>e.FullName));
    try{
     foreach(var e in zip.Entries){
      string target=Path.GetFullPath(Path.Combine(folder,e.FullName));
      if(!target.StartsWith(folder+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException();
      Directory.CreateDirectory(Path.GetDirectoryName(target));
      using(var source=e.Open())using(var dest=new FileStream(target,FileMode.CreateNew)){
       source.CopyTo(dest);if(dest.Length!=e.Length)throw new IOException("文件不完整");
      }
      done+=e.Length;p.Report((int)(100*done/total));
     }
     Shortcut(true);
     if(!test)using(var k=Registry.CurrentUser.CreateSubKey(key)){
      k.SetValue("DisplayName",title);k.SetValue("DisplayVersion","4.1.0");k.SetValue("Publisher","erliu231");
      k.SetValue("DisplayIcon",main);k.SetValue("InstallLocation",folder);k.SetValue("UninstallString",Q(un));k.SetValue("EstimatedSize",(int)(total/1024));
     }
    }catch{Remove();throw;}
   }
  }
 }
 [STAThread] static int Main(string[] args){
  try{
   Application.EnableVisualStyles();
   if(args.Contains("--remove")){
    if(test)folder=Path.Combine(Path.GetDirectoryName(Here),"验证安装");
    if(!test)System.Threading.Thread.Sleep(1200);
    Remove();if(!test)MessageBox.Show("已卸载。个人偏好已保留。",title);return 0;
   }
#if UNINSTALL
   if(MessageBox.Show("请先关闭智迹窗口。确定卸载？",title,MessageBoxButtons.YesNo)!=DialogResult.Yes)return 0;
   string temp=Path.Combine(Path.GetTempPath(),Guid.NewGuid()+".exe");
   File.Copy(Here,temp);Process.Start(temp,"--remove");return 0;
#else
   if(test){Install(new Progress<int>());return 0;}
   if(MessageBox.Show("安装智迹全球版，创建桌面快捷方式并打开应用。\n\n仅当前用户 · 约 100 MB\n"+folder+"\n\n内置本机服务，联网后从公开来源刷新。社区内容仅保存在本机。",title,MessageBoxButtons.OKCancel,MessageBoxIcon.Information)!=DialogResult.OK)return 0;
   var form=new Form{Text=title+"  正在安装…",Width=440,Height=95,StartPosition=FormStartPosition.CenterScreen,ControlBox=false};
   var bar=new ProgressBar{Dock=DockStyle.Fill};form.Controls.Add(bar);
   int result=0;
   form.Shown+=async delegate{
    var progress=new Progress<int>(v=>bar.Value=v);
    try{await Task.Run(()=>Install(progress));Process.Start(new ProcessStartInfo(main){WorkingDirectory=folder});}
    catch(Exception e){result=1;MessageBox.Show(e.Message,title);}
    finally{form.Close();}
   };Application.Run(form);return result;
#endif
  }catch(Exception ex){if(test)File.WriteAllText(Here+".error",ex.ToString());else MessageBox.Show(ex.Message,title);return 1;}
 }
 class Slice:Stream{
  Stream f;long offset;
  public Slice(Stream s,long n){f=s;offset=n;Position=0;}
  public override long Length{get{return f.Length-offset-8;}}
  public override long Position{get{return f.Position-offset;}set{f.Position=value+offset;}}
  public override bool CanRead{get{return true;}}public override bool CanSeek{get{return true;}}public override bool CanWrite{get{return false;}}
  public override long Seek(long n,SeekOrigin o){Position=(o==SeekOrigin.End?Length:o==SeekOrigin.Current?Position:0)+n;return Position;}
  public override int Read(byte[] b,int i,int n){return f.Read(b,i,(int)Math.Min(n,Length-Position));}
  public override void Flush(){}public override void SetLength(long n){throw new NotSupportedException();}public override void Write(byte[] b,int i,int n){throw new NotSupportedException();}
 }
}


