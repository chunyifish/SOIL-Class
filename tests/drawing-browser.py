from playwright.sync_api import sync_playwright
import threading, functools, http.server, json, base64
from pathlib import Path

class Silent(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Silent,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}"
calls={}
def route_api(route):
    action=route.request.url.rsplit('/',1)[1]
    calls[action]=calls.get(action,0)+1
    if action=="join" and calls[action]==1:
        return route.fulfill(status=503,json={})
    if action=="commit" and calls[action]==1:
        return route.abort()
    if action=="upload":
        assert b"PNG" in route.request.post_data_buffer
    if action=="create":
        assert len(route.request.post_data_buffer)<len(big)
    data=dict(roomId="test",title="QA",prompt="QA drawing",backgroundUrl=origin+"/slide.jpg",submitted=action=="commit",closed=False,uploadUrl=origin+"/upload",joinToken="test",joined=1)
    route.fulfill(json=data)

slide=Path("outputs/pilot-load/slide.jpg").read_bytes()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True)
    p=browser.new_page(viewport={"width":390,"height":844})
    p.set_default_timeout(12000)
    p.route("**/soil-drawing/*",route_api)
    p.route("**/upload",route_api)
    p.route("**/slide.jpg",lambda r:r.fulfill(body=slide,content_type="image/jpeg"))
    url=origin+"/cloud-student.html?drawing=test&api="+origin
    def enter():
        p.fill("input","QA")
        p.get_by_text("加入課堂",exact=True).click()
        p.wait_for_function("document.querySelector('canvas') && document.querySelector('img[alt=原題底圖]').naturalWidth>0")
    p.goto(url)
    enter()
    assert calls["join"]==2
    box=p.locator("canvas").bounding_box()
    p.mouse.move(box["x"]+5,box["y"]+10)
    p.mouse.down()
    p.mouse.move(box["x"]+80,box["y"]+80,steps=10)
    p.mouse.up()
    p.reload()
    enter()
    assert p.locator("canvas").evaluate("c=>c.getContext('2d').getImageData(0,0,960,540).data.some(x=>x)")
    p.get_by_text("送出手繪標註").click()
    p.get_by_text("作品已送達。").wait_for()
    assert calls["upload"]==1 and calls["commit"]==2
    p.wait_for_timeout(56000)
    assert "student-state" not in calls
    print('mobile retry, draft, upload recovery, polling stop OK',calls,flush=True)
    from PIL import Image
    import io,random
    buf=io.BytesIO()
    Image.frombytes('RGB',(1280,720),random.Random(4).randbytes(1280*720*3)).save(buf,'JPEG',quality=95)
    big=buf.getvalue()
    p.add_init_script("window.soilAPI={drawingKey:async()=>'',getDisplays:async()=>[{id:1,label:'screen'}],captureScreen:async()=>'data:image/jpeg;base64,"+base64.b64encode(big).decode()+"',setOverlayInteractive:()=>{},generateQrDataUrl:async()=>''}")
    p.set_viewport_size({"width":1280,"height":800})
    p.goto(origin+"/index.html#/drawing-pilot")
    p.get_by_text("進階設定",exact=False).click()
    p.get_by_label("Supabase Project URL").press_sequentially(origin)
    assert p.get_by_label("Supabase Project URL").input_value()==origin
    p.get_by_label("學生頁公開網址").fill(origin)
    p.get_by_label("大班教師授權碼").fill("fake")
    p.get_by_label("課堂名稱").fill("test")
    p.get_by_label("手繪題目").fill("draw")
    p.get_by_text("框選截圖").click()
    p.get_by_text("直接截整頁").click()
    p.get_by_text("建立課堂並派題").click()
    p.get_by_text("停止作答",exact=True).wait_for()
    assert calls["create"]==1
    print("teacher crop compression OK")
    browser.close()
server.shutdown()
