// Kiểm thử bộ đọc “Tổng hợp bán hàng” (không cần trình duyệt). Dữ liệu mẫu tự dựng, mô phỏng bố cục file thật.
const assert=require("assert");const SI=require("../src/sales-import.js");
const mkRows=(hdr,data)=>{const R=[];R[0]=["BẢNG DOANH THU BÁN HÀNG NĂM 2026"];hdr.forEach((r,i)=>{R[2+i]=r});return R.concat(data)};
const MH=Array.from({length:12},(_,i)=>"Tháng "+(i+1)).concat(["Tổng"]);
const f12=a=>a.concat(Array(12-a.length).fill(null));
// sheet kiểu Thaco: MÃ KH | Khách hàng | PT cũ | PT mới | T1..T12 | Tổng
const thaco=()=>{const R=[];R[0]=["BẢNG TỔNG HỢP"];R[3]=["MÃ KH","Khách hàng","PT cũ","PT mới",...MH];
 R[4]=["TỔNG",null,null,null,...f12([300,330,360]).map(v=>v||0),990];                                  // dòng TỔNG ở đầu (SUBTOTAL)
 R[5]=["BMW LVL","BMW LVL","Trần Phú Tâm","Tăng Trung Sơn",...f12([100,110,120]),330];
 R[6]=["BMW LVL","BMW LVL","Trần Phú Tâm","Trần Phú Tâm",...f12([50,null,60]),110];                  // cùng khách, người phụ trách khác
 R[7]=["KIA ĐIỆN BIÊN",null,"Công ty giữ lại","Nguyễn Năng Nghĩa",...f12([150,220,180]),550];         // tên nằm ở cột MÃ KH, cột Khách hàng trống
 R[8]=[null,null,null,null,...f12([])];                                                                // dòng mẫu trống
 R[9]=["TỔNG",null,null,null,...f12([300,330,360]),990];return R};                                     // dòng TỔNG ở cuối
// sheet kiểu TV 3s: Mã KH | PT cũ | PT mới | Tên khách hàng ; có dòng bị lọc ẩn (người ngoài nhóm) và ô lỗi #N/A (đã thành null)
const tv=()=>{const R=[];R[0]=["3S"];R[1]=["TỔNG HỢP BÁN HÀNG NĂM 2026"];R[2]=["Mã khách hàng","PT cũ","PT mới","Tên khách hàng",...MH];
 R[3]=["TỔNG",null,null,null,...f12([37,0,40]).map(v=>v||0),77];
 R[4]=["KH00079","X","Nguyễn Năng Nghĩa","CÔNG TY CỔ PHẦN TOYOTA LẠNG SƠN",...f12([10,null,20]),30];
 R[5]=["KH00200","Y","Nguyễn Thanh Ngọc","CHI NHÁNH NINH BÌNH",...f12([20,null,20]),40];
 R[6]=["KH09999","Z","Vũ Trung Hiếu","CÔNG TY NGOÀI NHÓM",...f12([5,5,5]),15];                        // sẽ bị ẩn bởi bộ lọc
 R[7]=["KH00500",null,null,null,...f12([7])];                                                         // mã KH không có trong bảng tra: không tên, không PT
 R[8]=[null,null,null,null,...f12([])];return R};
const book={sheets:[
 {name:"Thaco",state:"visible",size:100000,rows:thaco(),hidden:[]},
 {name:"TV 3s",state:"visible",size:100000,rows:tv(),hidden:[6]},
 {name:"THACO TỔNG T10",state:"visible",size:175e6,skipped:"huge",rows:[],hidden:[]},
 {name:"TỔNG DS NV",state:"visible",size:9000,rows:[["x"]],hidden:[]},
 {name:"HD 3s",state:"visible",size:9000,rows:thaco(),hidden:[]},
 {name:"DL TV",state:"visible",size:9000,rows:[["Mã","PT"]],hidden:[]},
 {name:"Bảng ẩn",state:"hidden",size:9000,rows:thaco(),hidden:[]},
 {name:"TST_SL",state:"visible",size:9000,rows:[["Ngày","Khách hàng","Số lượng"],["2026-10-01","A",1]],hidden:[]}]};
const an=SI.analyze(book,"Tổng_hợp_bán_hàng_BG-10_2026.xlsx");
assert(an.ok);assert.equal(an.year,2026);assert.equal(an.month,10);
const role=n=>an.sheets.find(s=>s.name===n).role;
assert.equal(role("Thaco"),"summary");assert.equal(role("TV 3s"),"summary");
assert.equal(role("THACO TỔNG T10"),"skip");assert(/quá lớn/.test(an.sheets[2].reason));                   // sheet khổng lồ: không đọc
assert.equal(role("TỔNG DS NV"),"skip");assert.equal(role("HD 3s"),"skip");assert.equal(role("DL TV"),"skip");  // sheet người dùng chọn bỏ qua
assert.equal(role("Bảng ẩn"),"skip");assert.equal(role("TST_SL"),"raw");                                   // sheet ẩn; sheet chi tiết gốc (không có cột tháng)
const th=an.sheets.find(s=>s.name==="Thaco");
assert.equal(th.parsed.rows.length,3);assert.equal(th.parsed.totals.length,2);assert.equal(th.line,"Thaco");
assert.equal(th.parsed.rows[2].name,"KIA ĐIỆN BIÊN");assert.equal(th.parsed.rows[2].ptOld,"Công ty giữ lại");   // tên lấy từ cột MÃ KH khi cột Khách hàng trống
assert.equal(th.parsed.rows[0].ptNew,"Tăng Trung Sơn");assert.equal(th.parsed.rows[1].ptNew,"Trần Phú Tâm"); // một khách, hai người phụ trách → hai dòng
let b=SI.build(an,{});
assert.equal(b.rows.length,3+3);                                                                            // Thaco 3 + TV 3s 3 (mặc định bỏ dòng ẩn)
const t=b.per.find(p=>p.line==="Thaco");assert.equal(t.ytd,990);assert(t.checks.every(c=>c.ok),"dòng TỔNG đầu và cuối đều khớp");
const v=b.per.find(p=>p.line==="3S Trí Việt");assert.equal(v.n,3);assert.equal(v.hiddenN,1);assert.equal(v.hiddenAmt,15);   // dòng ẩn được đếm riêng
assert.equal(v.ytd,77);                                                                                     // 3S ghi nhận 30+40+7, không gồm dòng ẩn 15
assert(v.checks.every(c=>c.ok));                                                                            // khớp dòng TỔNG vì dòng ẩn bị bỏ qua
assert.equal(b.rows.find(r=>r.name==="CHI NHÁNH NINH BÌNH").line,"3S Trí Việt");
const noName=b.rows.find(r=>r.code==="KH00500"||r.name==="KH00500");assert(noName,"dòng không tên vẫn giữ (dùng mã KH)");assert.equal(noName.ptNew,"");   // PT lỗi → trống
// nhập cả dòng ẩn
b=SI.build(an,{includeHidden:true});assert.equal(b.rows.length,3+4);const v2=b.per.find(p=>p.line==="3S Trí Việt");assert.equal(v2.ytd,77+15);assert(v2.checks.every(c=>!c.ok),"nhập cả dòng ẩn thì lệch dòng TỔNG của file → báo");
assert.deepEqual(v2.checks[0].diffs.map(d=>d.month),[1,2,3]);
// chọn mảng, đổi tên mảng
b=SI.build(an,{include:{"TV 3s":false},labels:{Thaco:"Thaco Auto"}});assert(b.rows.every(r=>r.line==="Thaco Auto"));assert.equal(b.rows.length,3);
// so sánh với dữ liệu đã có
const old=SI.build(an,{}).rows.map(r=>r.line==="Thaco"&&r.name==="KIA ĐIỆN BIÊN"?{...r,m:r.m.map((x,i)=>i===2?170:x)}:r);
const d=SI.diff(old,SI.build(an,{}),2026);assert.equal(d.find(x=>x.line==="Thaco").changedMonths[0].month,3);assert.equal(d.find(x=>x.line==="Thaco").changedMonths[0].from-0,d.find(x=>x.line==="Thaco").changedMonths[0].to-10);assert(d.find(x=>x.line==="Thaco").had);
assert.equal(SI.diff([],SI.build(an,{}),2026).every(x=>!x.had),true);
// tên file
assert.deepEqual(SI.periodFromFile("Tổng_hợp_bán_hàng_BG-10_2026.xlsx"),{month:10,year:2026});assert.deepEqual(SI.periodFromFile("BG 3.2026.xlsx"),{month:3,year:2026});assert.deepEqual(SI.periodFromFile("abc_2026.xlsx"),{month:null,year:2026});
// không có bảng tổng hợp → báo rõ
assert.equal(SI.analyze({sheets:[{name:"x",state:"visible",rows:[["a","b"],[1,2]],hidden:[]}]},"a.xlsx").ok,false);
console.log("sales-import: tất cả kiểm thử đạt");
