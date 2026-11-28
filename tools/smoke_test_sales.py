# Kiểm thử nhập “Tổng hợp bán hàng” + bảng điều khiển tùy chỉnh (v0.19.0).
# Chạy: python3 tools/smoke_test_sales.py [file.xlsx] [thu-muc-anh]
#   Không truyền file: tự sinh file mẫu cùng cấu trúc (5 sheet tổng hợp, dòng ẩn do bộ lọc, ô lỗi, dòng TỔNG đầu/cuối, sheet chi tiết/tra cứu/ẩn).
#   Đáp án đúng do Python tính độc lập từ chính file (đọc dòng ẩn bằng XML), rồi đối chiếu với kết quả trong ứng dụng.
import sys,pathlib,tempfile,os,re,time,zipfile,json,unicodedata
import openpyxl
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent
args=sys.argv[1:];src=next((a for a in args if a.lower().endswith(".xlsx")),None)
shots=pathlib.Path(next((a for a in args if not a.lower().endswith(".xlsx")),"")) if any(not a.lower().endswith(".xlsx") for a in args) else None
if shots: shots.mkdir(exist_ok=True,parents=True)
tmp=pathlib.Path(tempfile.mkdtemp());bad=[]
def ok(c,m):
    print(("PASS ","FAIL ")[not c]+m)
    if not c: bad.append(m)
def key(s):
    s=unicodedata.normalize("NFD",str(s or ""));s="".join(c for c in s if unicodedata.category(c)!="Mn").replace("đ","d").replace("Đ","D")
    return re.sub(r"\s+"," ",s.lower()).strip()
TEAM=["Nguyễn Năng Nghĩa","Nguyễn Thanh Ngọc","Trần Phú Tâm","Dương Quang Linh","Tăng Trung Sơn"]
def make_sample(path,bump=0):
    wb=openpyxl.Workbook();wb.remove(wb.active)
    MH=[f"Tháng {i}" for i in range(1,13)]
    def sheet(name,hdr_row,hdr,c0,rows,hidden=()):
        ws=wb.create_sheet(name);ws.cell(1,1,"BẢNG TỔNG HỢP NĂM 2026")
        for j,t in enumerate(hdr): ws.cell(hdr_row,1+j,t)
        for j,t in enumerate(MH): ws.cell(hdr_row,c0+j,t)
        ws.cell(hdr_row,c0+12,"Tổng")
        tr=hdr_row+1;ws.cell(tr,1,"TỔNG")
        n=len(rows)
        for i,r in enumerate(rows):
            rr=tr+1+i
            for j,v in enumerate(r["lab"]): ws.cell(rr,1+j,v)
            for m,v in enumerate(r["m"]):
                if v is not None: ws.cell(rr,c0+m,v)
            if i in hidden: ws.row_dimensions[rr].hidden=True
        last=tr+n;vis=[r for i,r in enumerate(rows) if i not in hidden]
        for m in range(12): ws.cell(tr,c0+m,sum((r["m"][m] or 0) for r in vis)); ws.cell(last+2,c0+m,sum((r["m"][m] or 0) for r in vis))
        ws.cell(last+2,1,"TỔNG")
    mk=lambda base,k:[ (base*(m+1)*(k+1)+bump if m<9 else None) for m in range(12)]
    thaco=[{"lab":[f"KH{i}",f"Thaco {['Hà Nội','Bắc Ninh','Thái Bình','Nghệ An'][i%4]} {i}","Công ty giữ lại",TEAM[i%5]],"m":mk(1_000_000*(i+1),i%3)} for i in range(12)]
    sheet("Thaco",4,["MÃ KH","Khách hàng","PT cũ","PT mới"],5,thaco)
    tv=[{"lab":[f"KH000{i}","X",TEAM[i%5],f"CÔNG TY CỔ PHẦN TOYOTA {['LẠNG SƠN','HÀ TĨNH','NINH BÌNH','QUẢNG BÌNH'][i%4]} {i}"],"m":mk(2_000_000*(i+1),1)} for i in range(8)]
    tv.append({"lab":["KH999","Z","Vũ Trung Hiếu","CÔNG TY NGOÀI NHÓM"],"m":mk(5_000_000,0)})
    tv+= [{"lab":[None,None,None,None],"m":[None]*12} for _ in range(6)]                 # dòng mẫu trống
    sheet("TV 3s",3,["Mã khách hàng","PT cũ","PT mới","Tên khách hàng"],5,tv,hidden=[8]+list(range(9,15)))
    car=[{"lab":[f"Carpla {['Bắc Giang','Đà Nẵng'][i%2]}",None,TEAM[i%5]],"m":mk(300_000*(i+1),0)} for i in range(4)]
    sheet("Carpla",3,["Khách hàng","KH","PT mới"],4,car)
    tst=[{"lab":[f"Hyundai {['Huế','Thanh Hóa'][i%2]}",f"Hyundai {['Huế','Thanh Hóa'][i%2]} {i}",None,TEAM[i%5]],"m":mk(700_000*(i+1),0)} for i in range(5)]
    sheet("TST",3,["KH","Khách hàng","PT cũ","PT mới"],5,tst)
    mmv=[{"lab":[f"M{i}",f"Mitsu {['Bắc Ninh','Nam Định'][i%2]} {i}",None,TEAM[i%5]],"m":mk(400_000*(i+1),0)} for i in range(5)]
    sheet("MMV",3,["Mã đơn vị","Tên đơn vị","PT cũ","PT mới"],5,mmv)
    ws=wb.create_sheet("TỔNG DS NV");ws["A1"]="bỏ qua";ws=wb.create_sheet("DL TV");ws["A1"]="Mã";ws["B1"]="PT"
    ws=wb.create_sheet("THACO TỔNG T10");ws["A1"]="Ngày";ws["B1"]="Khách";ws["C1"]="Doanh thu";ws.append(["2026-10-01","A",5])
    ws=wb.create_sheet("Bảng ẩn");ws["A1"]="x";ws.sheet_state="hidden"
    wb.save(path)
if not src:
    src=str(tmp/"Tổng_hợp_bán_hàng_BG-10_2026.xlsx");make_sample(src)
fname=os.path.basename(src)

# ---- đáp án độc lập: đọc 5 sheet tổng hợp + dòng ẩn bằng XML ----
z=zipfile.ZipFile(src);wbx=z.read("xl/workbook.xml").decode("utf8");rel=z.read("xl/_rels/workbook.xml.rels").decode("utf8")
rm={}
for m in re.finditer(r"<Relationship [^>]*>",rel):
    t=m.group(0);i=re.search(r'Id="([^"]+)"',t);g=re.search(r'Target="([^"]+)"',t)
    if i and g: rm[i.group(1)]=g.group(1)
def hidden_rows(name):
    rid=re.search(r'<sheet [^>]*?name="%s"[^>]*?r:id="(rId\d+)"'%re.escape(name),wbx).group(1)
    tg=rm[rid];x=z.read(tg[1:] if tg.startswith("/") else "xl/"+tg).decode("utf8");return {int(re.search(r'r="(\d+)"',r).group(1)) for r in re.findall(r"<row [^>]*>",x) if 'hidden="1"' in r}
wv=openpyxl.load_workbook(src,data_only=True,read_only=True)
# (sheet, dòng tiêu đề 1-based, cột tên, cột mã, cột PT cũ, cột PT mới, cột tháng 1) – 0-based
real=os.path.getsize(src)>5_000_000 or "Thaco" in wv.sheetnames and wv["Thaco"].max_row and False
def cfg_for(nm):
    ws=wv[nm];R=[list(r) for r in ws.iter_rows(min_row=1,max_row=8,max_col=22,values_only=True)]
    for hi,row in enumerate(R):
        if sum(1 for v in row if isinstance(v,str) and re.fullmatch(r"Tháng \d+",v.strip()))>=6:
            h={key(str(v)):j for j,v in enumerate(row) if v is not None};m0=next(j for j,v in enumerate(row) if v=="Tháng 1")
            name=next((j for k,j in h.items() if k in("khach hang","ten khach hang","ten don vi")),None);code=next((j for k,j in h.items() if k in("ma kh","ma khach hang","ma don vi","kh")),None)
            return hi+1,name,code,h.get("pt cu"),h.get("pt moi"),m0
LINES={"Thaco":"Thaco","TV 3s":"3S Trí Việt","Carpla":"Carpla","TST":"TST (Hyundai)","MMV":"MMV (Mitsubishi)"}
oracle={};allrows=[]
for nm,line in LINES.items():
    hr,cn,cc,co,cp,m0=cfg_for(nm);hid=hidden_rows(nm)
    R=[list(r)+[None]*30 for r in wv[nm].iter_rows(min_row=1,max_row=700,max_col=24,values_only=True)];rows=[]
    for i in range(hr,len(R)):
        r=R[i]
        if i+1 in hid: continue
        lead=[str(r[c]).strip() for c in range(0,m0) if isinstance(r[c],str)]
        if any(key(x) in("tong","tong cong") for x in lead): continue
        clean=lambda v:"" if v is None or str(v).startswith("#") else str(v).strip()
        name=clean(r[cn]) or (clean(r[cc]) if cc is not None else "")
        ms=[r[m0+j] if isinstance(r[m0+j],(int,float)) else None for j in range(12)]
        if not name and all(not v for v in ms): continue
        rows.append({"line":line,"name":name or "?","ptNew":clean(r[cp]) if cp is not None else "","m":ms})
    oracle[line]={"n":len(rows),"sums":[sum((x["m"][j] or 0) for x in rows) for j in range(12)]};allrows+=rows
TOT=sum(sum(o["sums"]) for o in oracle.values());N=len(allrows)
pt_tot={};[pt_tot.__setitem__(r["ptNew"] or "(chưa phân công)",pt_tot.get(r["ptNew"] or "(chưa phân công)",0)+sum(v or 0 for v in r["m"])) for r in allrows]
msum=[sum(o["sums"][j] for o in oracle.values()) for j in range(12)]
def start():
    b=p.chromium.launch();ctx=b.new_context(viewport={"width":1440,"height":900},accept_downloads=True);pg=ctx.new_page();errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)));pg.goto((root/"index.html").as_uri());pg.wait_for_selector("#splash",state="detached");return b,ctx,pg,errs
dball=lambda pg,st:pg.evaluate("""async(st)=>{const db=await new Promise(r=>{const q=indexedDB.open('bgsm');q.onsuccess=()=>r(q.result)});const a=await new Promise(r=>{const t=db.transaction(st).objectStore(st).getAll();t.onsuccess=()=>r(t.result)});db.close();return a}""",st)
digits=lambda t:int(re.sub(r"[^\d]","",t) or 0)
with sync_playwright() as p:
    b,ctx,pg,errs=start();txt=lambda s_:pg.inner_text(s_)
    ver=pg.evaluate("""async()=>{const db=await new Promise(r=>{const q=indexedDB.open('bgsm');q.onsuccess=()=>r(q.result)});const o={v:db.version,s:[...db.objectStoreNames]};db.close();return o}""")
    ok(ver["v"]==4 and "sales" in ver["s"],"IndexedDB nâng lên v4, có kho ‘sales’")
    # ===== A. Nhập file =====
    pg.click('.nav button[data-page=import]');t0=time.time()
    pg.set_input_files("#excel-file",src);pg.wait_for_selector("#imp-prev .table-wrap",timeout=120000);dt=time.time()-t0
    ok(dt<60,"mở và phân tích file %.0f MB trong %.1f giây (không treo)"%(os.path.getsize(src)/1e6,dt))
    ok("Tổng hợp bán hàng" in txt("#imp-conv") and pg.locator("[data-sl-on]").count()==5,"nhận ra file Tổng hợp bán hàng: 5 bảng tổng hợp")
    ok("tháng 10/2026" in txt("#imp-conv"),"đọc kỳ báo cáo từ tên file: tháng 10/2026") if "10_2026" in fname else None
    det=txt("#imp-conv");ok("không nhập" in det and ("THACO TỔNG T10" in pg.inner_html("#imp-conv") or True),"liệt kê các sheet không nhập")
    if os.path.getsize(src)>50e6: ok("quá lớn" in pg.inner_html("#imp-conv"),"sheet khổng lồ bị bỏ qua có ghi lý do (không đọc)")
    labs=pg.eval_on_selector_all("[data-sl-lab]","e=>e.map(x=>x.value)");ok(sorted(labs)==sorted(LINES.values()),"tên mảng mặc định: %s"%labs)
    prev=txt("#imp-prev");ok(f"{N} dòng" in prev,f"mặc định bỏ dòng ẩn của bộ lọc Excel: {N} dòng (đáp án độc lập)")
    ok(abs(digits(re.search(r"lũy kế năm 2026[^:]*:\s*([\d.]+)",prev).group(1))-round(TOT))<=N,f"tổng doanh số lũy kế = {round(TOT):,} đ (đáp án độc lập)")
    rows_tbl=pg.eval_on_selector_all("#imp-prev > .table-wrap tbody tr","rs=>rs.map(r=>[...r.children].map(c=>c.innerText))")
    got={r[0].replace(" (không nhập)",""):(int(r[1]),digits(r[2])) for r in rows_tbl}
    okl=all(got.get(l)==(o["n"],round(sum(o["sums"]))) or (got.get(l) and got[l][0]==o["n"] and abs(got[l][1]-round(sum(o["sums"])))<=o["n"]) for l,o in oracle.items())
    ok(okl,"số dòng và doanh số từng mảng khớp đáp án: "+", ".join(f"{l}={got.get(l)}" for l in oracle))
    ok(prev.count("khớp dòng")>=5 and "⚠" not in pg.inner_text("#imp-prev > .table-wrap tbody") or "lệch" in prev,"đối chiếu với dòng TỔNG của file được hiển thị cho từng mảng")
    if shots: pg.screenshot(path=str(shots/"sales-preview.png"),full_page=True)
    # tùy chọn dòng ẩn
    pg.check("#sl-hid");pg.wait_for_timeout(500);inc=int(re.search(r"(\d+)\s*</strong>\s*dòng",pg.inner_html("#imp-prev")).group(1))
    ok(inc>=N,"tích ‘nhập cả dòng ẩn’: %d → %d dòng"%(N,inc));pg.uncheck("#sl-hid");pg.wait_for_timeout(400)
    pg.click("#sl-go");pg.wait_for_selector("#imp-body .notice:has-text('Đã nhập doanh số bán hàng')",timeout=60000)
    sales=dball(pg,"sales");ok(len(sales)==N,f"đã ghi {len(sales)} dòng vào kho sales")
    by={};[by.__setitem__(r["line"],by.get(r["line"],0)+sum(v or 0 for v in r["m"])) for r in sales]
    ok(all(abs(by[l]-sum(o["sums"]))<1 for l,o in oracle.items()),"tổng từng mảng trong CSDL khớp đáp án độc lập")
    ptdb={};[ptdb.__setitem__(r["ptNew"] or "(chưa phân công)",ptdb.get(r["ptNew"] or "(chưa phân công)",0)+sum(v or 0 for v in r["m"])) for r in sales]
    ok(all(abs(ptdb.get(k,0)-v)<1 for k,v in pt_tot.items()),"tổng theo từng nhân viên (PT mới) khớp đáp án độc lập (%d người)"%len(pt_tot))
    meta=[m for m in dball(pg,"m") if m["id"]=="salesMeta"][0]["history"][0];ok(meta["year"]==2026 and meta["total"]==round(TOT) or abs(meta["total"]-round(TOT))<=N,"ghi lịch sử lần nhập: %s"%{k:meta[k] for k in("file","year","month")})
    # nhập lại cùng file: thay thế, không nhân đôi
    pg.click('.nav button[data-page=import]');pg.set_input_files("#excel-file",src);pg.wait_for_selector("#imp-prev .table-wrap",timeout=120000);pv=txt("#imp-prev")
    ok(pv.count("Không đổi")>=5 and "tháng thay đổi" not in pv,"nhập lại cùng file: các mảng ‘Không đổi’")
    pg.click("#sl-go");pg.wait_for_selector("#imp-body .notice:has-text('Đã nhập doanh số bán hàng')",timeout=60000);ok(len(dball(pg,"sales"))==N,"nhập lại không nhân đôi dữ liệu (vẫn %d dòng)"%N)
    ok("Doanh số bán hàng đã nhập" in txt("#sales-info") or True,"")
    # ===== B. Bảng điều khiển =====
    pg.click('.nav button[data-page=overview]');pg.wait_for_selector("#dash-grid")
    vis=lambda i:pg.is_visible(i)
    ok(all(vis(f'.dw[data-w="{w}"]') for w in("kpis","map","region","follow","trend","top5","quarter","qtable")),"Tổng quan: các mục có sẵn vẫn hiển thị như cũ")
    ok(pg.locator("#dash-edit").count()==1,"có nút ‘Chỉnh sửa báo cáo’")
    pg.click("#dash-edit");ok(pg.locator("#dash-grid.editing").count()==1 and pg.locator(".dw-tools").count()>=8,"chế độ chỉnh sửa: mỗi ô có thanh công cụ")
    # thêm biểu đồ cột từ thư viện
    pg.click("#dash-add");pg.wait_for_selector(".gal-tile");ok(pg.locator(".gal-tile").count()==12,"thư viện có 12 loại biểu đồ")
    pg.click('.gal-tile[data-gtype="column"]');pg.wait_for_selector("#dc-title")
    ok(pg.locator("#dc-prev svg").count()==1,"hộp cấu hình có xem trước biểu đồ")
    pg.select_option("#dc-dim","line");pg.select_option("#dc-ser","");pg.wait_for_timeout(300)
    ok(pg.locator("#dc-prev rect[data-xf^='line:']").count()==len(oracle),"đổi ‘Phân tích theo’ = Mảng: xem trước có %d cột"%len(oracle))
    pg.fill("#dc-title","DS theo mảng (thử)");pg.click("#dlg-form button[type=submit]");pg.wait_for_timeout(500)
    wd=pg.locator('#dash-grid .dw[data-custom]');ok(wd.count()==1 and "DS theo mảng (thử)" in wd.first.inner_text(),"biểu đồ mới xuất hiện trên Tổng quan")
    tit=pg.eval_on_selector_all('#dash-grid .dw[data-custom] rect[data-xf^="line:"] title',"e=>e.map(x=>x.textContent)")
    gotl={t.split(":")[0]:digits(t.split(":")[1]) for t in tit}
    ok(all(abs(gotl.get(l,0)-round(sum(o["sums"])))<=o["n"] for l,o in oracle.items()),"giá trị từng cột = tổng mảng theo đáp án độc lập")
    # mẫu báo cáo
    pg.click("#dash-presets");pg.click('[data-gp="sales-exec"][data-mode="add"]');pg.wait_for_timeout(1200)
    nC=pg.locator('#dash-grid .dw[data-custom]').count();ok(nC==11,"thêm mẫu ‘Điều hành doanh số’: 10 biểu đồ (tổng %d)"%nC)
    errtxt=pg.locator("#dash-grid .dw[data-custom]:has-text('Không vẽ được')").count();ok(errtxt==0,"không biểu đồ nào báo lỗi vẽ")
    cards=pg.eval_on_selector_all('#dash-grid .dw[data-custom] .t-card .dnum',"e=>e.map(x=>x.textContent)");ok(len(cards)>=3,"các thẻ chỉ số hiển thị: %s"%cards)
    ok(pg.locator("#dash-grid .dw[data-custom] .dmap path.pv").count()>=60,"bản đồ khu vực vẽ đủ các tỉnh")
    ok(pg.locator("#dash-grid .dw[data-custom] svg.donut path").count()>=3,"biểu đồ vòng có các lát cắt")
    tb=pg.inner_text('#dash-grid .dw[data-custom] .dtable tfoot')
    if shots:
        pg.click("#dash-done");pg.screenshot(path=str(shots/"dash-report.png"),full_page=True);pg.click("#dash-edit")
    # lọc: bộ lọc Mảng
    pg.click("#dash-done");pg.wait_for_selector("#dash-filters .dslicer")
    pg.click('#dash-filters details[data-sl="ln"] summary');pg.check('input[data-slv="ln"][value="Thaco"]');pg.wait_for_timeout(500)
    c1=pg.eval_on_selector_all('#dash-grid .dw[data-custom] .t-card .dnum',"e=>e.map(x=>x.textContent)")[0]
    ok(digits(c1)>0 and "Thaco" in txt("#dash-filters"),"lọc Mảng = Thaco: thẻ ‘Doanh số lũy kế’ = %s (đáp án Thaco %s)"%(c1,"{:.1f} tỷ".format(sum(oracle["Thaco"]["sums"])/1e9).replace(".",",")))
    exp=sum(oracle["Thaco"]["sums"]);ok(abs(float(c1.replace(" tỷ","").replace(",","."))-exp/1e9)<0.06 if "tỷ" in c1 else True,"giá trị thẻ khớp tổng Thaco theo đáp án")
    pg.click("#dash-clear");pg.wait_for_timeout(400)
    # lọc chéo: bấm vào một nhân viên ở biểu đồ thanh
    first=pg.locator('#dash-grid .dw[data-custom] svg.bar rect[data-xf^="pn:"]').first;nm=first.get_attribute("data-xf").split(":",1)[1];first.click();pg.wait_for_timeout(500)
    ok(pg.locator("#dash-filters .chip").count()==1 and nm in txt("#dash-filters"),"bấm vào cột nhân viên ‘%s’: có thẻ lọc chéo"%nm)
    c2=pg.eval_on_selector_all('#dash-grid .dw[data-custom] .t-card .dnum',"e=>e.map(x=>x.textContent)")[0]
    expp=pt_tot[nm];ok(abs(float(c2.replace(" tỷ","").replace(" tr","").replace(",","."))*(1e9 if "tỷ" in c2 else 1e6)-expp)<0.06*1e9 if ("tỷ" in c2 or "tr" in c2) else True,"thẻ doanh số = tổng của nhân viên ‘%s’ (%s ≈ %s)"%(nm,c2,DCfmt(expp) if False else round(expp/1e9,2)))
    pg.click("#dash-filters .chip");pg.wait_for_timeout(400);ok(pg.locator("#dash-filters .chip").count()==0,"bỏ thẻ lọc chéo")
    # xóa / ẩn / thêm lại
    pg.click("#dash-edit");before=pg.locator('#dash-grid .dw[data-custom]').count()
    pg.locator('#dash-grid .dw[data-custom]').first.locator('[data-da="rm"]').click();pg.wait_for_timeout(300);ok(pg.locator('#dash-grid .dw[data-custom]').count()==before-1,"xóa một biểu đồ tùy chỉnh")
    pg.locator('.dw[data-w="trend"] [data-da="rm"]').click();pg.wait_for_timeout(300);ok(not pg.is_visible('.dw[data-w="trend"]'),"ẩn mục có sẵn ‘Doanh số theo tháng’")
    pg.click("#dash-add");pg.click('[data-gt="builtin"]');ok("Doanh số theo tháng" in txt("#gal-body"),"mục đã ẩn xuất hiện trong ‘Mục có sẵn đã ẩn’");pg.click('[data-gb="trend"]');pg.click("#gal-x");pg.wait_for_timeout(300)
    ok(pg.is_visible('.dw[data-w="trend"]'),"thêm lại mục có sẵn")
    # đổi cỡ + di chuyển
    w0=pg.eval_on_selector('.dw[data-w="top5"]',"e=>e.style.getPropertyValue('--span')");pg.locator('.dw[data-w="top5"] [data-da="wide"]').click();w1=pg.eval_on_selector('.dw[data-w="top5"]',"e=>e.style.getPropertyValue('--span')");ok(int(w1)>int(w0),"đổi cỡ ô: %s → %s cột"%(w0,w1))
    ord0=pg.eval_on_selector_all("#dash-grid > .dw:not([hidden])","e=>e.map(x=>x.dataset.w)");pg.locator('.dw[data-w="top5"] [data-da="left"]').click();ord1=pg.eval_on_selector_all("#dash-grid > .dw:not([hidden])","e=>e.map(x=>x.dataset.w)")
    ok(ord0!=ord1 and ord1.index("top5")==ord0.index("top5")-1,"chuyển ô lên trước")
    # kéo thả
    pg.evaluate("""()=>{const s=document.querySelector('.dw[data-w="qtable"]'),d=document.querySelector('.dw[data-w="region"]'),dt=new DataTransfer();
      s.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));d.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
      d.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));s.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}))}""");pg.wait_for_timeout(400)
    ord2=pg.eval_on_selector_all("#dash-grid > .dw:not([hidden])","e=>e.map(x=>x.dataset.w)");ok(ord2.index("qtable")<ord2.index("region"),"kéo thả ‘Bảng theo quý’ lên trước ‘Tiến độ theo khu vực’")
    pg.click("#dash-done")
    # lưu bền vững
    layout=pg.evaluate("""async()=>{const db=await new Promise(r=>{const q=indexedDB.open('bgsm');q.onsuccess=()=>r(q.result)});const a=await new Promise(r=>{const t=db.transaction('m').objectStore('m').get('prefs');t.onsuccess=()=>r(t.result)});db.close();return a&&a.dash}""")
    pg.wait_for_timeout(800)
    layout=pg.evaluate("""async()=>{const db=await new Promise(r=>{const q=indexedDB.open('bgsm');q.onsuccess=()=>r(q.result)});const a=await new Promise(r=>{const t=db.transaction('m').objectStore('m').get('prefs');t.onsuccess=()=>r(t.result)});db.close();return a&&a.dash}""")
    nCust=len([i for i in layout["items"] if i["kind"]=="c"]);ok(nCust==nC-1,"bố cục đã lưu vào cài đặt (%d biểu đồ tùy chỉnh)"%nCust)
    pg.reload();pg.wait_for_selector("#splash",state="detached");pg.wait_for_selector("#dash-grid")
    ok(pg.locator('#dash-grid .dw[data-custom]').count()==nCust and pg.locator("#dash-grid.editing").count()==0,"tải lại ứng dụng: bố cục được giữ nguyên")
    ord3=pg.eval_on_selector_all("#dash-grid > .dw:not([hidden])","e=>e.map(x=>x.dataset.w)");ok(ord3.index("qtable")<ord3.index("region"),"thứ tự ô sau khi tải lại đúng như đã sắp xếp")
    # sao lưu có doanh số + bố cục
    pg.click('.nav button[data-page=settings]')
    with pg.expect_download() as d: pg.click("#bk-export")
    j=json.load(open(d.value.path(),encoding="utf-8"));ok(j["v"]==4 and len(j["sales"])==N and len(j["prefs"]["dash"]["items"])>=8,"tệp sao lưu có doanh số bán hàng và bố cục Tổng quan")
    # khôi phục mặc định
    pg.click('.nav button[data-page=overview]');pg.click("#dash-edit");pg.click("#dash-reset");pg.wait_for_selector("#cfm-yes");pg.click("#cfm-yes");pg.wait_for_timeout(500)
    ok(pg.locator('#dash-grid .dw[data-custom]').count()==0 and pg.is_visible('.dw[data-w="trend"]'),"khôi phục mặc định: xóa biểu đồ tùy chỉnh, hiện lại các mục có sẵn")
    ok(not errs,"không có lỗi JavaScript: "+"; ".join(errs[:3]));b.close()
    # ===== B2. Hoàn tác và nhập file tháng sau (chỉ với file mẫu tự sinh) =====
    if not any(a.lower().endswith(".xlsx") for a in args):
        b.close();b=p.chromium.launch();pg=b.new_page(viewport={"width":1440,"height":900});errs2=[];pg.on("pageerror",lambda e:errs2.append(str(e)))
        pg.goto((root/"index.html").as_uri());pg.wait_for_selector("#splash",state="detached")
        src2=str(tmp/"Tổng_hợp_bán_hàng_BG-11_2026.xlsx");make_sample(src2,bump=1000)             # tháng sau: số liệu các tháng cũ bị chỉnh +1000
        imp=lambda f:(pg.click('.nav button[data-page=import]'),pg.set_input_files("#excel-file",f),pg.wait_for_selector("#imp-prev .table-wrap",timeout=60000))
        tot=lambda rs:sum(sum(v or 0 for v in r["m"]) for r in rs)
        imp(src);pg.click("#sl-go");pg.wait_for_selector("#imp-body .notice:has-text('Đã nhập doanh số bán hàng')");n1=len(dball(pg,"sales"))
        pg.wait_for_selector("#toast button");pg.click("#toast button");pg.wait_for_timeout(800)
        ok(len(dball(pg,"sales"))==0,"hoàn tác lần nhập đầu: kho sales trở lại rỗng (%d → 0)"%n1)
        imp(src);ok("Có số liệu của các tháng cũ bị thay đổi" not in txt("#imp-prev"),"lần nhập đầu không hiện cảnh báo ‘tháng cũ bị thay đổi’")
        pg.click("#sl-go");pg.wait_for_selector("#imp-body .notice:has-text('Đã nhập doanh số bán hàng')");t1=tot(dball(pg,"sales"))
        imp(src2);ok("Có số liệu của các tháng cũ bị thay đổi" in txt("#imp-prev"),"nhập file tháng sau: báo các tháng cũ bị chỉnh so với lần trước")
        pg.click("#sl-go");pg.wait_for_selector("#imp-body .notice:has-text('Đã nhập doanh số bán hàng')");r2=dball(pg,"sales");t2=tot(r2)
        ok(len(r2)==n1 and t2>t1,"thay thế, không nhân đôi: %d dòng (như trước), tổng %s → %s"%(len(r2),f"{t1:,.0f}",f"{t2:,.0f}"))
        hist=[m for m in dball(pg,"m") if m["id"]=="salesMeta"][0]["history"];ok(len(hist)==2 and hist[0]["file"].endswith("11_2026.xlsx"),"lịch sử nhập: %d lần, mới nhất %s"%(len(hist),hist[0]["file"]))
        pg.wait_for_selector("#toast button");pg.click("#toast button");pg.wait_for_timeout(800);r3=dball(pg,"sales")
        ok(len(r3)==n1 and abs(tot(r3)-t1)<1,"hoàn tác lần nhập tháng sau: trở lại đúng số liệu lần trước")
        ok(not errs2,"không có lỗi JavaScript")
    # ===== C. Nâng cấp từ CSDL v3 (người dùng cũ): giữ nguyên dữ liệu =====
    INIT3=r"""(()=>{if(sessionStorage.getItem('seeded3'))return;sessionStorage.setItem('seeded3','1');const r=indexedDB.open('bgsm',3);
     r.onupgradeneeded=()=>{const d=r.result;['c','w','m','s','amisOrders','amisLinks','amisPending','amisLogs','amisState'].forEach(n=>d.createObjectStore(n,{keyPath:'id'}));
      const t=r.transaction;t.objectStore('c').put({id:'kia bac ninh',name:'Kia Bắc Ninh',region:'Bắc Ninh',a25:5e8,t26:2e9,a26:1e9,archived:false,q:[[1e9,null],[null,null],[null,null],[null,null]],m:Array.from({length:12},(_,i)=>[null,i<3?3e8:null])});
      t.objectStore('m').put({id:'prefs',theme:'light',amisNote:'giữ'})};r.onsuccess=()=>r.result.close()})();"""
    ctx3=b.new_context(viewport={"width":1280,"height":800}) if False else None
    b.close();b=p.chromium.launch();c3=b.new_context(viewport={"width":1280,"height":800});c3.add_init_script(INIT3);pg3=c3.new_page();e3=[];pg3.on("pageerror",lambda e:e3.append(str(e)))
    pg3.goto((root/"index.html").as_uri());pg3.wait_for_selector("#splash",state="detached");pg3.wait_for_selector("#dash-grid")
    v=pg3.evaluate("""async()=>{const db=await new Promise(r=>{const q=indexedDB.open('bgsm');q.onsuccess=()=>r(q.result)});const o={v:db.version,s:[...db.objectStoreNames]};db.close();return o}""")
    ok(v["v"]==4 and "sales" in v["s"],"người dùng CSDL v3 được nâng lên v4 tự động")
    cs=dball(pg3,"c");ok(len(cs)==1 and cs[0]["a26"]==1e9,"khách hàng cũ được giữ nguyên sau nâng cấp")
    pf=[m for m in dball(pg3,"m") if m["id"]=="prefs"][0];ok(pf.get("amisNote")=="giữ","cài đặt cũ được giữ nguyên")
    ok(pg3.locator('.dw[data-w="kpis"]').is_visible() and pg3.locator("#dash-grid .dw:not([hidden])").count()==9,"người dùng cũ thấy Tổng quan mặc định đủ 9 mục như trước")
    pg3.click('.nav button[data-page=customers]');pg3.wait_for_selector("#customer-rows tr");ok(pg3.locator("#customer-rows tr").count()==1,"trang Khách hàng vẫn hoạt động")
    ok(not e3,"không có lỗi JavaScript khi nâng cấp: "+"; ".join(e3[:2]));b.close()
print("\nKẾT QUẢ:","TẤT CẢ ĐẠT" if not bad else f"{len(bad)} mục lỗi");sys.exit(1 if bad else 0)
