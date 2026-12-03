import sys,subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8768','-d','/home/claude/harness'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
jobs=[a.split('=',1) for a in sys.argv[1:]]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for name,q in jobs:
        pg=b.new_page(viewport={'width':1920,'height':916}); pg.goto('http://localhost:8768/fx.html?'+q)
        try: pg.wait_for_function('window.DONE||window.ERR',timeout=60000)
        except Exception as e: print('timeout')
        print(name,'ERR',pg.evaluate('window.ERR')); pg.locator('#c').screenshot(path=f'/home/claude/harness/fx_{name}.png'); pg.close()
    b.close()
srv.terminate()
