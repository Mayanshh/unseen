import sys,subprocess,time,base64,json
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
from scipy import ndimage as ndi
from scipy.optimize import minimize
W,H=640,306
srv=subprocess.Popen(['python3','-m','http.server','8766','-d','/home/claude/harness'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
import subprocess as sp
def getframe(ts):
    sp.run(['ffmpeg','-v','error','-y','-ss',str(ts),'-i','/mnt/user-data/uploads/unseenStudios-hero_1.mp4','-frames:v','1','/tmp/ff.png'])
    return Image.open('/tmp/ff.png').crop((0,82,1920,998)).resize((W,H),Image.LANCZOS).convert('L')
tgt=getframe(9.0)
def edges(a):
    a=ndi.gaussian_filter(a.astype(float),1.2); gx=ndi.sobel(a,1); gy=ndi.sobel(a,0); return np.hypot(gx,gy)
T=edges(np.array(tgt))
# mask: text block, nav, footer, sphere zone excluded
mask=np.ones((H,W),bool)
mask[int(.25*H):int(.62*H),int(.30*W):int(.72*W)]=False
mask[:int(.12*H),:]=False; mask[int(.86*H):,:]=False
# also only upper ~62% (water/reflection differ)
mask[int(.66*H):,:]=False
Tm=T*mask; Tm=ndi.gaussian_filter(Tm,2.0)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H}); pg.goto('http://localhost:8766/index.html?w=%d&h=%d'%(W,H)); pg.wait_for_function('window.DONE||window.ERR',timeout=90000); print('ERR',pg.evaluate('window.ERR'))
    def render(prm):
        cx,cz,yaw,fov,cy,pit=prm
        look=[cx-np.sin(yaw)*np.cos(pit), cy+np.sin(pit), cz-np.cos(yaw)*np.cos(pit)]  # yaw=0 looks toward -z
        pg.evaluate('(a)=>window.R(a[0],a[1],a[2],a[3])',[[cx,cy,cz],look,fov,['room1','room2','arch','rocks']])
        buf=base64.b64decode(pg.evaluate('window.PIX()')); a=np.frombuffer(buf,np.uint8).reshape(H,W,4)[::-1,:,:3]
        return a
    def cost(prm):
        a=render(prm); g=(a@np.array([.299,.587,.114])); E=edges(g)*mask; E=ndi.gaussian_filter(E,2.0)
        e=E/ (np.linalg.norm(E)+1e-9); t=Tm/(np.linalg.norm(Tm)+1e-9); return -float((e*t).sum())
    b0=json.load(open('/home/claude/harness/best.json')); s0=list(b0)+[0.0]
    res=None
    for s in (s0,[s0[0]+.004,s0[1]-.004,s0[2]-.03,s0[3]+1,s0[4],0.02],[s0[0]-.004,s0[1]+.004,s0[2]+.03,s0[3]-1,s0[4],-0.02]):
        r=minimize(cost,s,method='Nelder-Mead',options={'xatol':1e-6,'fatol':1e-6,'maxiter':260})
        print('refine',round(r.fun,4),list(np.round(r.x,5)))
        if res is None or r.fun<res.fun: res=r
    print('BEST',res.fun,list(res.x))
    json.dump(list(res.x),open('/home/claude/harness/best6.json','w'))
    Image.fromarray(render(res.x)).save('/home/claude/harness/best.png')
    b.close()
srv.terminate()
