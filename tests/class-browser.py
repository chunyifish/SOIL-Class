from playwright.sync_api import sync_playwright
from pathlib import Path
import uuid, threading, functools, http.server, sys
from urllib.parse import urlencode

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
api='https://hinfmupesrivsjecbtln.supabase.co'
room=str(uuid.uuid4())
base='https://soil-class-drawing-pilot.chunyifish.chatgpt.site/' if '--live' in sys.argv else f'http://127.0.0.1:{server.server_port}/cloud-student.html'
with sync_playwright() as pw:
    client=pw.request.new_context(extra_http_headers={'x-soil-teacher':Path('outputs/SOIL-Class-大班測試-教師授權碼.txt').read_text().strip()})
    rev=0
    def teacher(op,**data):
        global rev
        payload=dict(room=room,revision=rev,**data)
        url=api+'/functions/v1/soil-class/'+op
        if data.get('question',{}).get('type')=='drawing':
            import json
            res=client.post(url,multipart={'payload':json.dumps(payload),'image':{'name':'slide.jpg','mimeType':'image/jpeg','buffer':Path('outputs/pilot-load/slide.jpg').read_bytes()}})
        else: res=client.post(url,data=payload)
        assert res.ok,res.status
        d=res.json()
        rev=d.get('revision',rev)
        return d
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.set_default_timeout(24000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.name))
    teacher('start',title='Browser QA',roster=[],code='4567')
    try:
        page.goto(base+'?'+urlencode(dict(session=room,code='4567',api=api)))
        page.get_by_placeholder('請輸入姓名').fill('QA')
        page.get_by_text('進入課堂',exact=True).click()
        page.get_by_text('已成功連線',exact=True).wait_for()
        teacher('launch',question=dict(type='mcq',title='QA 1',options=['alpha','beta']))
        page.get_by_text('alpha',exact=True).click()
        page.get_by_text('送出答案',exact=True).click()
        page.get_by_text('更新答案',exact=True).wait_for()
        page.reload()
        page.get_by_text('更新答案',exact=True).wait_for()
        assert teacher('close')['answers'][0]['selectedIndices']==[0]
        assert teacher('rerun')['activeQuestion']['previousRound']['totalResponses']==1
        page.get_by_text('送出答案',exact=True).wait_for()
        teacher('launch',question=dict(type='drawing',title='QA 2'))
        canvas=page.locator('canvas').first
        canvas.wait_for()
        page.wait_for_function('document.querySelector("canvas").parentElement.querySelector("img")?.naturalWidth > 0')
        box=canvas.bounding_box()
        page.mouse.move(box['x']+50,box['y']+60)
        page.mouse.down()
        page.mouse.move(box['x']+130,box['y']+80,steps=10)
        page.mouse.up()
        page.get_by_text('送出手繪標註',exact=True).click()
        page.get_by_text('更新手繪標註',exact=True).wait_for()
        assert teacher('close')['answers'][0]['inkOnly']
        assert not errors, errors
    except Exception:
        print(errors,page.locator('body').inner_text()[:180])
        raise
    finally: teacher('stop')
    page.get_by_text('本堂課已結束',exact=True).wait_for()
    print('browser OK')
    browser.close()
server.shutdown()
