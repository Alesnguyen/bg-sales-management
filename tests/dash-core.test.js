// Kiểm thử lõi bảng điều khiển tùy chỉnh (không cần trình duyệt).
const assert=require("assert");const D=require("../src/dash-core.js");
const rows=[
 {year:2026,line:"Thaco",name:"BMW LVL",ptNew:"Tâm",ptOld:"Sơn",m:[100,200,300,null,0,0,0,0,0,0,0,0]},
 {year:2026,line:"Thaco",name:"Kia <img src=x onerror=alert(1)>",ptNew:"Nghĩa",ptOld:"",m:[50,null,150,null,0,0,0,0,0,0,0,0]},
 {year:2026,line:"Carpla",name:"BMW LVL",ptNew:"Tâm",ptOld:"",m:[null,40,0,null,0,0,0,0,0,0,0,0]},
 {year:2025,line:"Thaco",name:"BMW LVL",ptNew:"Tâm",ptOld:"",m:[10,10,10,10,10,10,10,10,10,10,10,10]}];
const F=D.factsSales(rows,n=>/kia/i.test(n)?"Hà Nội":"Bắc Ninh");
// facts: bỏ ô trống (null), giữ số 0
assert.equal(F.filter(f=>f.y===2026).length,11+10+10);assert.equal(D.years(F).join(),"2025,2026");
const F26=D.filterFacts(F,{y:2026});
// gom nhóm theo mảng; tổng đúng
let a=D.aggregate(F26,{dim:"line",measure:"rev"});assert.equal(a.cats[0].label,"Thaco");assert.equal(a.cats[0].v,800);assert.equal(a.cats[1].v,40);assert.equal(a.total,840);
assert(Math.abs(a.cats[0].share-800/840)<1e-9);
// theo tháng: chỉ đến tháng cuối có số liệu (T3), không kéo các tháng trống; có chia nhóm
a=D.aggregate(F26,{dim:"month",series:"line",measure:"rev"});assert.deepEqual(a.cats.map(c=>c.label),["T1","T2","T3"]);assert.deepEqual(a.series.map(s=>s.key),["Thaco","Carpla"]);assert.deepEqual(a.series[0].vals,[150,200,450]);assert.deepEqual(a.series[1].vals,[0,40,0]);
a=D.aggregate(F26,{dim:"month",measure:"rev",allMonths:true});assert.equal(a.cats.length,11);                    // allMonths: giữ cả các tháng có số 0 (T5-T12), không tạo tháng giả cho T4 không có dữ kiện
// số khách hàng có doanh số = đếm khách khác 0 (BMW LVL tính 1 lần dù ở 2 mảng)
assert.equal(D.aggregate(F26,{dim:"year",measure:"cust"}).total,2);assert.equal(D.aggregate(F26,{dim:"line",measure:"cust"}).cats.find(c=>c.key==="Thaco").v,2);
// top N + gộp “Khác”
const many=Array.from({length:8},(_,i)=>({year:2026,line:"L",name:"KH"+i,ptNew:"P",ptOld:"",m:[(i+1)*10]}));const Fm=D.factsSales(many,()=>"X");
a=D.aggregate(Fm,{dim:"cu",measure:"rev",top:3});assert.equal(a.cats.length,4);assert.equal(a.cats[0].v,80);assert(/Khác \(5\)/.test(a.cats[3].label));assert.equal(a.cats[3].v,10+20+30+40+50);assert.equal(a.total,360);
a=D.aggregate(Fm,{dim:"cu",measure:"rev",top:3,others:false});assert.equal(a.cats.length,3);
a=D.aggregate(Fm,{dim:"cu",measure:"rev",sort:"asc",top:2});assert.equal(a.cats[0].v,10);
// bộ lọc: nhiều giá trị, theo nhân viên và khu vực
assert.equal(D.aggregate(D.filterFacts(F26,{pn:["Tâm"]}),{dim:"year",measure:"rev"}).total,100+200+300+40);
assert.equal(D.aggregate(D.filterFacts(F26,{rg:["Hà Nội"],ln:["Thaco"]}),{dim:"year",measure:"rev"}).total,200);
assert.equal(D.aggregate(D.filterFacts(F26,{mo:[2,3]}),{dim:"year",measure:"rev"}).total,200+300+150+40);
assert.equal(D.aggregate(F26,{dim:"po",measure:"rev"}).cats.some(c=>c.label==="(không có PT cũ)"),true);
// nguồn khách hàng: doanh số, mục tiêu, % hoàn thành
const cus=[{name:"A",region:"Hà Nội",t26:1000,m:Array.from({length:12},(_,i)=>[5,i<3?100:null])},{name:"B",region:"Hà Nội",t26:500,m:Array.from({length:12},()=>[null,null])},{name:"Cũ",archived:true,t26:9,m:[]}];
const C=D.factsCus(cus,c=>"Đang hoạt động");
assert.equal(D.scalar(D.filterFacts(C,{y:2026}),"rev"),300);assert.equal(D.scalar(C,"t26"),1500);assert.equal(D.scalar(C,"prog").toFixed(4),(300/1500).toFixed(4));
a=D.aggregate(C,{dim:"month",series:"year",measure:"rev"});assert.equal(a.cats.length,12);assert.deepEqual(a.series.map(s=>s.key),[2025,2026].filter(y=>true));
// vẽ biểu đồ: không lỗi, có thuộc tính lọc chéo, tên khách bị thoát ký tự
a=D.aggregate(F26,{dim:"cu",measure:"rev"});
for(const [n,h] of [["bar",D.bar(a,{dim:"cu"})],["column",D.column(a,{dim:"cu"})],["donut",D.donut(a,{dim:"cu"})],["treemap",D.treemap(a,{dim:"cu"})],["table",D.table(a,{dim:"cu"})],["line",D.line(a,{dim:"cu"})]]){
  assert(!/<img /i.test(h),n+": tên khách phải được thoát ký tự (chống chèn mã)");assert(/data-xf="cu:/.test(h),n+": có thuộc tính lọc chéo");}
assert(D.bar(a,{dim:"cu"}).includes("&lt;img"));
assert(D.column({cats:[],series:[],total:0,empty:true},{}).includes("Không có dữ liệu"));assert(D.donut({cats:[{key:"a",label:"a",v:0}],series:[],total:0},{}).includes("Không có dữ liệu"));
assert(D.gauge(50,0,{}).includes("Chưa có chỉ tiêu"));assert(D.gauge(50,100,{}).includes("50,0%"));assert(D.gauge(150,100,{}).includes("150,0%"));
assert(D.card(1.5e9,{delta:-0.123}).includes("▼"));
// treemap: tổng diện tích các ô = diện tích khung
const sq=D.squarify([{v:6},{v:6},{v:4},{v:3},{v:2},{v:2},{v:1}],0,0,560,280);assert.equal(sq.length,7);assert(Math.abs(sq.reduce((t,r)=>t+r.w*r.h,0)-560*280)<1);
assert.equal(D.short(1.5e9),"1,5 tỷ");assert.equal(D.short(320e6),"320 tr");assert.equal(D.short(-2.5e9),"−2,5 tỷ");assert.equal(D.short(12500),"12.500");
// bố cục: mặc định = các mục có sẵn; làm sạch dữ liệu lưu; bù mục thiếu ở trạng thái ẩn
let L=D.defaultLayout();assert.equal(L.items.length,D.BUILTINS.length);assert(L.items.every(i=>i.kind==="b"&&!i.hidden));
const w=D.makeWidget("column","sales");assert.equal(w.kind,"c");assert.equal(w.cfg.series,"line");assert(w.title.length>3);
const L2=D.normalizeLayout({v:1,items:[{id:"top5",kind:"b",span:4,hidden:true},{id:"zzz",kind:"b",span:6},w,{...w,id:"bad",type:"khong-co"},{id:w.id,kind:"c",type:"column"}],filters:{y:2026,ln:["Thaco"]}});
assert.equal(L2.items[0].id,"top5");assert.equal(L2.items[0].hidden,true);assert(!L2.items.some(i=>i.id==="zzz"||i.id==="bad"));assert.equal(L2.items.filter(i=>i.id===w.id).length,1);
assert(D.BUILTINS.every(b=>L2.items.some(i=>i.id===b.id)),"mục có sẵn bị thiếu được bù lại (ẩn) để thêm lại");assert.equal(L2.filters.y,2026);
assert.equal(D.normalizeLayout(null).items.length,D.BUILTINS.length);assert.equal(D.normalizeLayout({items:[{id:"kpis",kind:"b",span:5}]}).items[0].span,6);   // cỡ không hợp lệ → mặc định
// mẫu báo cáo: mọi biểu đồ trong mẫu đều hợp lệ và tạo được
for(const p of D.PRESETS){assert(p.items.length>=3,p.id);for(const it of p.items){assert(D.TYPES[it.type],p.id+": loại "+it.type);const x=D.makeWidget(it.type,it.src,it);assert(D.WIDTHS.includes(x.span),p.id);assert(D.DIMS[x.cfg.dim]&&(!x.cfg.series||D.DIMS[x.cfg.series]),p.id+": chiều");assert(D.MEASURES[x.cfg.measure]);assert(D.DIMS[x.cfg.dim].src.includes(x.cfg.src),p.id+": chiều "+x.cfg.dim+" phải có ở nguồn "+x.cfg.src)}}
assert.equal(Object.keys(D.TYPES).length,12);
assert.equal(D.defaultTitle("stacked",{measure:"rev",dim:"pn",series:"line"}),"Doanh số theo nhân viên, chia theo mảng");assert.equal(D.defaultTitle("card",{measure:"rev",src:"sales"}),"Doanh số lũy kế");
console.log("dash-core: tất cả kiểm thử đạt");
