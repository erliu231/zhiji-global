from pathlib import Path
from PIL import Image
import subprocess,zipfile,struct,shutil,sys
root=Path(__file__).resolve().parents[1]
work=Path(sys.argv[1]).resolve()
app=work/'app'
app.mkdir(exist_ok=True,parents=True)
runtime=Path(sys.argv[2]).resolve()
subprocess.run(['node','desktop/bundle.cjs',str(app)],cwd=root,check=True,env=dict(__import__('os').environ,NODE_PATH=str(Path(sys.argv[3]).resolve())))
shutil.copy2(runtime/'node.exe',app/'node.exe')
shutil.copy2(runtime/'LICENSE',app/'Node-LICENSE.txt')
for lib in ['react','react-dom','scheduler','lucide-react']:
    shutil.copy2(Path(sys.argv[3]).resolve()/lib/'LICENSE',app/(lib+'-LICENSE.txt'))
Image.open(root/'public/app-512.png').save(work/'app.ico',sizes=[(16,16),(32,32),(48,48),(64,64),(256,256)])
for dest,src,flags in [('app/ZhijiBeta41.exe','Launcher',[]),('app/Uninstall.exe','Setup',['/define:UNINSTALL']),('setup.exe','Setup',[])]:
    subprocess.run(['C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe','/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+','/r:System.IO.Compression.dll','/r:Microsoft.CSharp.dll','/win32icon:app.ico','/out:'+dest]+flags+[str(root/'desktop'/(src+'.cs'))],cwd=work,check=True)
with zipfile.ZipFile(work/'payload.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in app.rglob('*'):
        if f.is_file():z.write(f,f.relative_to(app).as_posix())
with (work/'Zhiji-Beta-4.1.0-x64.exe').open('wb') as dest:
    with (work/'setup.exe').open('rb') as src:shutil.copyfileobj(src,dest)
    start=dest.tell()
    with (work/'payload.zip').open('rb') as src:shutil.copyfileobj(src,dest)
    dest.write(struct.pack('<q',start))


