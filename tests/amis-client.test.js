const assert=require("assert"),fs=require("fs"),os=require("os"),path=require("path");const A=require("../amis.js");
const ss={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from("ENC:"+Buffer.from(s).toString("base64")),decryptString:b=>Buffer.from(b.toString().slice(4),"base64").toString()};
const newDir=()=>fs.mkdtempSync(path.join(os.tmpdir(),"amis-"));
const CRM="https://amisapp.misa.vn/crm/gc/api/public/api/v2",DEV="https://developer.misa.vn/apis/amiscrm/v1",CONNECT="https://crmconnect.misa.vn/api/v2";
const mk=n=>Array.from({length:n},(_,i)=>({oid:"O"+i,sale_order_no:"SO"+i,aid:"A"+(i%3),account_name:"KH "+(i%3),odate:"2026-03-0"+(1+i%9),mdate:new Date(Date.UTC(2026,2,30,10,0)-i*3600e3).toISOString(),status:i%2?"Hoàn thành":"Mới",own:["Nguyễn Năng Nghĩa","Trần Phú Tâm","Dương Quang Linh"][i%3],kg:i%5===0,amt:String(1000*(i+1))}));
const DATA=mk(230);
/* MISA giả lập: crm = API đúng theo tài liệu MISA; dev = trang web trả 200 HTML; connect = 404. Có thể chỉnh yêu cầu về cách gửi token / API Key. */
function misa(opt={}){
  const o={need:"bearer",needKey:false,dev:"html",crm:true,...opt},st={calls:[],tokenCalls:0,expire401:false,r429:0};
  const res=(s,j,h={},ct="application/json")=>({status:s,headers:{get:k=>({"retry-after":h["retry-after"]||null,"content-type":ct})[k.toLowerCase()]||null},text:async()=>typeof j==="string"?j:JSON.stringify(j)});
  const fn=async(url,init)=>{const u=new URL(url);st.calls.push({url,method:init.method,h:init.headers});const hd=init.headers||{},key=hd["api-key"]||hd["X-API-Key"];
    if(u.host==="developer.misa.vn"&&o.dev==="html")return res(200,"<!doctype html><html><head><title>MISA Developer</title></head><body>Đăng nhập cổng nhà phát triển</body></html>",{},"text/html; charset=utf-8");
    if(u.host==="developer.misa.vn"&&o.dev==="redirect")throw Object.assign(new TypeError("fetch failed"),{cause:new Error("unexpected redirect")});
    if(u.host==="crmconnect.misa.vn")return res(404,{message:"Not found"});
    if(u.host!=="amisapp.misa.vn"||!o.crm)return res(404,"nope",{},"text/plain");
    if(o.needKey&&key!=="KEY12345")return res(401,{message:"missing api key"});
    if(u.pathname.endsWith("/Account")){st.tokenCalls++;const b=JSON.parse(init.body);if(b.client_id!=="CID98765"||b.client_secret!=="SECRET4321")return res(401,{success:false,message:"Sai thông tin: "+b.client_secret});return res(200,{success:true,data:{access_token:"TOKEN-ABCDEFGHIJ",expires_in:3600}})}
    const auth=hd.Authorization,mis=hd["X-MISA-AccessToken"];
    const okAuth=o.need==="bearer"?auth==="Bearer TOKEN-ABCDEFGHIJ":o.need==="raw"?auth==="TOKEN-ABCDEFGHIJ":mis==="TOKEN-ABCDEFGHIJ";
    if(st.expire401){st.expire401=false;return res(401,{})}
    if(!okAuth||hd.ClientId!=="CID98765")return res(401,{message:"Unauthorized"});
    if(st.r429>0){st.r429--;return res(429,{},{"retry-after":"0"})}
    const p=+u.searchParams.get("page"),ps=+u.searchParams.get("pageSize");return res(200,{success:true,data:DATA.slice((p-1)*ps,p*ps),total:DATA.length})};
  fn.st=st;return fn;
}
const client=(f,dir,baseUrl)=>A.create({safeStorage:ss,dir:dir||newDir(),fetchImpl:f,minGapMs:0,baseUrl:baseUrl||CRM});
const creds={apiKey:"KEY12345",clientId:"CID98765",clientSecret:"SECRET4321"};
(async()=>{
 // ===== A. Luồng bình thường theo tài liệu MISA (địa chỉ CRM, Authorization: Bearer) =====
 let f=misa(),dir=newDir(),a=client(f,dir);
 assert.equal(a.status().complete,false);assert.equal(a.status().config.base,CRM);   // mặc định = địa chỉ trong tài liệu MISA
 let r=await a.test();assert.equal(r.ok,false);assert.equal(r.code,"NOT_CONFIGURED");
 r=await a.saveSecrets({apiKey:"KEY12345",clientId:"CID98765",clientSecret:"WRONG-SECRET"});assert.equal(r.ok,true);assert.equal(r.complete,true);
 assert(!fs.readFileSync(path.join(dir,"amis-secrets.bin")).toString().includes("WRONG-SECRET"));   // không lưu dạng thô
 r=await a.test();assert.equal(r.ok,false);assert.equal(r.code,"AUTH");assert(!r.message.includes("WRONG-SECRET"));   // máy chủ lặp lại secret trong lỗi → vẫn bị che
 await a.saveSecrets({clientSecret:"SECRET4321"});r=await a.test();assert.equal(r.ok,true);assert(/đọc được danh sách đơn hàng/.test(r.detail));
 const tk=f.st.calls.find(c=>c.url.endsWith("/Account"));assert.equal(JSON.parse(tk.method==="POST"?"{}":"{}").x,undefined);
 assert(!("api-key" in tk.h)&&!("X-API-Key" in tk.h),"mặc định không gửi API Key tới địa chỉ CRM");
 // thăm dò cấu trúc & kéo đơn
 r=await a.probe("SaleOrders");assert.equal(r.ok,true);assert.equal(r.listPath,"data");assert.equal(r.total,230);assert(r.fields.some(x=>x.path==="account_name"));
 assert.equal((await a.probe("Hack")).ok,false);
 const map={owner:"own",consign:"kg",orderId:"oid",orderNo:"sale_order_no",accountId:"aid",accountName:"account_name",orderDate:"odate",modified:"mdate",status:"status",amount:"amt"};
 r=await a.fetchOrders({map,pageSize:100});assert.equal(r.ok,true);assert.equal(r.orders.length,230);assert.equal(r.pages,3);
 assert.deepEqual(Object.keys(r.statuses).sort(),["Hoàn thành","Mới"]);assert.equal(Object.keys(r.owners).length,3);assert.equal(r.owners["Nguyễn Năng Nghĩa"],77);
 assert.deepEqual(Object.keys(r.consigns).sort(),["false","true"]);assert.equal(r.consigns["true"],46);assert.equal(r.orders.find(x=>x.id==="O0").consign,"true");assert.equal(r.maxModified,Date.UTC(2026,2,30,10,0));
 r=await a.fetchOrders({map,pageSize:100,stopBefore:Date.UTC(2026,2,30,10,0)-10*3600e3});assert.equal(r.pages,1);assert.equal(r.stoppedEarly,true);
 f.st.tokenCalls=0;f.st.expire401=true;f.st.r429=1;r=await a.fetchOrders({map,pageSize:200,maxPages:1});assert.equal(r.ok,true);assert(f.st.tokenCalls>=1);        // 401 giữa chừng → làm mới token; 429 → thử lại
 r=await a.fetchOrders({map:{...map,amount:"khong_co"},pageSize:200,maxPages:1});assert.equal(r.ok,true);assert.equal(r.orders.length,0);assert(r.invalid.length>0);
 // ===== B. Đúng tình huống đã gặp: địa chỉ trả về trang web (HTTP 200, HTML) → thông báo phải nói rõ nguyên nhân =====
 f=misa();a=client(f,newDir(),DEV);await a.saveSecrets(creds);
 r=await a.test();assert.equal(r.ok,false);assert.equal(r.code,"BAD_RESPONSE");
 assert(/HTTP 200/.test(r.message)&&/text\/html/.test(r.message)&&/nội dung bắt đầu/.test(r.message)&&/Tự dò/.test(r.message),"thông báo cần nêu mã HTTP, loại nội dung, vài chữ đầu: "+r.message);
 assert(!/SECRET4321|KEY12345/.test(r.message));
 // ===== C. Tự dò: bắt đầu từ địa chỉ sai (DEV) → tìm ra địa chỉ CRM + Bearer, ghi nhớ cho lần sau =====
 f=misa();dir=newDir();a=client(f,dir,DEV);await a.saveSecrets(creds);
 r=await a.autoDetect();assert.equal(r.ok,true);assert.equal(r.config.base,CRM);assert.equal(r.config.header,"bearer");assert.equal(r.config.sendKey,false);
 assert(r.attempts.length>=2&&r.attempts[r.attempts.length-1].ok);assert(!JSON.stringify(r).match(/SECRET4321|KEY12345|TOKEN-ABCDEFGHIJ/),"lịch sử thử không chứa khóa/token");
 assert.equal(client(f,dir,DEV).status().config.base,CRM);                                                        // cấu hình được lưu: lần mở sau dùng đúng địa chỉ
 assert.equal((await client(f,dir,DEV).test()).ok,true);
 // Authorization không có chữ Bearer
 f=misa({need:"raw"});a=client(f,newDir());await a.saveSecrets(creds);r=await a.autoDetect();assert.equal(r.ok,true);assert.equal(r.config.header,"raw");
 // X-MISA-AccessToken
 f=misa({need:"misa"});a=client(f,newDir());await a.saveSecrets(creds);r=await a.autoDetect();assert.equal(r.ok,true);assert.equal(r.config.header,"misa");
 // cổng yêu cầu kèm API Key
 f=misa({needKey:true});a=client(f,newDir());await a.saveSecrets(creds);r=await a.autoDetect();assert.equal(r.ok,true);assert.equal(r.config.sendKey,true);
 const kc=f.st.calls.filter(c=>c.h&&c.h["api-key"]);assert(kc.length>0&&kc.every(c=>c.h["api-key"]==="KEY12345"));
 // thông tin sai → thử hết rồi báo rõ, kèm chi tiết từng lần
 f=misa();a=client(f,newDir());await a.saveSecrets({apiKey:"KEY12345",clientId:"CID98765",clientSecret:"SAI-SECRET"});r=await a.autoDetect();
 assert.equal(r.ok,false);assert.equal(r.code,"AUTODETECT");assert(r.attempts.length>=6&&r.attempts.every(x=>!x.ok));assert(!JSON.stringify(r).includes("SAI-SECRET"));assert(r.attempts.some(x=>/HTTP 200/.test(x.note)&&/text\/html/.test(x.note)));
 // chưa nhập đủ khóa
 assert.equal((await client(misa(),newDir()).autoDetect()).code,"NOT_CONFIGURED");
 // ===== D. Phân loại lỗi mạng =====
 f=misa({dev:"redirect"});a=client(f,newDir(),DEV);await a.saveSecrets(creds);r=await a.test();assert.equal(r.code,"REDIRECT");assert(/chuyển hướng/.test(r.message));
 a=client(async()=>{throw new TypeError("fetch failed")},newDir());await a.saveSecrets(creds);assert.equal((await a.test()).code,"OFFLINE");assert.equal((await a.autoDetect()).code,"OFFLINE");
 // ===== E. An toàn địa chỉ: chỉ https và *.misa.vn =====
 assert.throws(()=>A.create({safeStorage:ss,dir:newDir(),baseUrl:"https://evil.example.com/v1"}));assert.throws(()=>A.create({safeStorage:ss,dir:newDir(),baseUrl:"http://amisapp.misa.vn/x"}));
 assert.throws(()=>A.create({safeStorage:ss,dir:newDir(),baseUrl:"https://misa.vn.evil.com/x"}));
 const real=A.create({safeStorage:ss,dir:newDir()});assert.equal(real.status().config.base,CRM);
 assert.equal((await real.setConfig({base:"https://evil.example.com/v1"})).ok,false);assert.equal((await real.setConfig({base:"https://crmconnect.misa.vn/api/v2",header:"raw",sendKey:true})).ok,true);assert.equal(real.status().config.header,"raw");
 // không có mã hóa → từ chối lưu khóa
 r=await client(misa(),newDir()+"2").saveSecrets(creds);assert.equal(r.ok,true);
 const c0=A.create({safeStorage:{isEncryptionAvailable:()=>false},dir:newDir(),fetchImpl:misa(),baseUrl:CRM});r=await c0.saveSecrets(creds);assert.equal(r.code,"NO_ENCRYPTION");
 r=await a.clearSecrets();assert.equal(r.complete,false);
 console.log("amis-client: tất cả kiểm thử đạt");
})().catch(e=>{console.error(e);process.exit(1)});
