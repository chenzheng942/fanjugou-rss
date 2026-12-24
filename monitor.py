import os, re, json, hashlib
from datetime import datetime, timezone
from urllib.parse import urlparse, urldefrag
from xml.etree.ElementTree import Element, SubElement, ElementTree
from playwright.sync_api import sync_playwright

START_URL=os.getenv("TARGET_URL","https://ios.fanjugou1224.top/")
MAX_PAGES=int(os.getenv("MAX_PAGES","60"))
MAX_DEPTH=int(os.getenv("MAX_DEPTH","2"))
STATE="state.json"; FEED="docs/rss.xml"

def norm(u):
    u,_=urldefrag(u)
    p=urlparse(u)
    if p.scheme not in ("http","https"): return None
    return u.rstrip("/") or u

def crawl():
    host=urlparse(START_URL).netloc.lower()
    queue=[(START_URL,0)]; seen=set(); pages={}
    with sync_playwright() as p:
        browser=p.chromium.launch()
        ctx=browser.new_context(ignore_https_errors=True)
        while queue and len(seen)<MAX_PAGES:
            url,depth=queue.pop(0); url=norm(url)
            if not url or url in seen or urlparse(url).netloc.lower()!=host: continue
            seen.add(url); page=ctx.new_page()
            try:
                page.goto(url,wait_until="domcontentloaded",timeout=30000)
                page.wait_for_timeout(1500)
                title=(page.title() or url).strip()
                raw=page.locator("a[href]").evaluate_all("(es)=>es.map(a=>({u:a.href,t:(a.innerText||a.getAttribute('aria-label')||'').trim()}))")
                links={}
                for a in raw:
                    u=norm(a["u"])
                    if not u: continue
                    label=re.sub(r"\s+"," ",a["t"])[:160] or u
                    links[u]=label
                    path=urlparse(u).path.lower()
                    if depth<MAX_DEPTH and urlparse(u).netloc.lower()==host and not re.search(r"\.(jpg|jpeg|png|gif|webp|pdf|zip|rar|mp4|mp3|css|js|ico|woff2?)$",path):
                        queue.append((u,depth+1))
                pages[url]={"title":title,"links":links}
            except Exception as e:
                pages[url]={"title":url,"links":{},"error":str(e)[:200]}
            finally: page.close()
        browser.close()
    return pages

def main():
    os.makedirs("docs",exist_ok=True)
    current=crawl()
    try:
        old=json.load(open(STATE,encoding="utf-8")).get("pages",{})
    except Exception: old={}
    now=datetime.now(timezone.utc); events=[]
    for pu,d in current.items():
        if d.get("error"):
            print(f"Skip failed page: {pu}: {d['error']}")
            d = old.get(pu, d)
            current[pu] = d
        previous_page = old.get(pu, {})
        if pu in old and not d.get("error") and previous_page.get("title") != d.get("title"):
            events.append(("页面标题变化", d.get("title", pu), pu, pu))
        before=previous_page.get("links",{}); after=d.get("links",{})
        for u,label in after.items():
            if u not in before: events.append(("新增链接",label,u,pu))
            elif before[u]!=label: events.append(("链接名称变化",label,u,pu))
        for u,label in before.items():
            if u not in after: events.append(("链接移除",label,u,pu))
        if pu not in old: events.append(("发现页面",d["title"],pu,pu))
    rss=Element("rss",version="2.0"); ch=SubElement(rss,"channel")
    for tag,val in [("title","番番狗网站变更监控"),("link",START_URL),("description","监控公开网页的站内页面和链接变化。"),("language","zh-cn"),("lastBuildDate",now.strftime("%a, %d %b %Y %H:%M:%S GMT")),("ttl","15")]:
        SubElement(ch,tag).text=val
    for kind,label,u,source in events[:500]:
        it=SubElement(ch,"item"); SubElement(it,"title").text=f"[{kind}] {label}"
        SubElement(it,"link").text=u
        SubElement(it,"guid",isPermaLink="false").text=hashlib.sha1((kind+u).encode()).hexdigest()
        SubElement(it,"description").text=f"变化：{kind}；来源页面：{source}；目标链接：{u}"
        SubElement(it,"pubDate").text=now.strftime("%a, %d %b %Y %H:%M:%S GMT")
    if not events:
        it=SubElement(ch,"item"); SubElement(it,"title").text=f"检查完成：未发现链接变化（{len(current)}页）"
        SubElement(it,"link").text=START_URL
        SubElement(it,"guid",isPermaLink="false").text=hashlib.sha1(now.isoformat().encode()).hexdigest()
        SubElement(it,"description").text="本轮未发现新增、移除或改名链接。"
        SubElement(it,"pubDate").text=now.strftime("%a, %d %b %Y %H:%M:%S GMT")
    ElementTree(rss).write(FEED,encoding="utf-8",xml_declaration=True)
    with open(STATE,"w",encoding="utf-8") as f: json.dump({"checked_at":now.isoformat(),"pages":current},f,ensure_ascii=False,indent=2)
    print(f"Scanned {len(current)} pages; {len(events)} changes.")

if __name__=="__main__": main()
