import sys,subprocess,time,json
from playwright.sync_api import sync_playwright
q=sys.argv[1] if len(sys.argv)>1 else ''; out=sys.argv[2] if len(sys.argv)>2 else 'out.png'
srv=subprocess.Popen(['python3','-m','http.server','8765','-d','/home/claude/harness'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1280,'height':612}); logs=[]
    pg.on('console',lambda m:logs.append(m.text)); pg.on('pageerror',lambda e:logs.append(str(e)))
    pg.goto('http://localhost:8765/index.html?'+q); 
    try: pg.wait_for_function('window.DONE||window.ERR',timeout=60000)
    except Exception as e: print('timeout',logs)
    print('ERR',pg.evaluate('window.ERR')); 
    if '--info' in sys.argv: print(json.dumps(pg.evaluate('({L:window.LAYOUT,N:window.NODEINFO})'))[:6000])
    pg.locator('#c').screenshot(path=out); b.close()
finally: srv.terminate()
