# File “Tổng hợp bán hàng BG” hằng tháng: cấu trúc dữ liệu và cách nhập vào BG (v0.19.0)

Phân tích dựa trên file `Tổng hợp bán hàng BG-10_2026.xlsx` (28 sheet, 21 MB). BG đọc **chỉ các sheet tổng hợp theo tháng**; mọi sheet còn lại bị bỏ qua và được ghi rõ lý do khi nhập.

## 1. Vai trò của từng sheet

| Nhóm | Sheet | BG xử lý |
|---|---|---|
| **Bảng tổng hợp theo tháng (được nhập)** | `Thaco`, `TV 3s`, `Carpla`, `TST`, `MMV` | Đọc. Mỗi dòng = một (khách hàng × người phụ trách), 12 cột Tháng 1…Tháng 12 lũy kế từ đầu năm. |
| Dữ liệu chi tiết gốc của tháng | `THACO TỔNG T10`, `TV 3s-T10.2026`, `BH CARPLA 10.2026`, `TST_SL`, `SL_MMV` | Không nhập. Đây là nguồn của cột tháng hiện tại trong sheet tổng hợp (công thức SUMIF). Không có cột tháng nên BG tự nhận là “chi tiết gốc”. |
| Bạn đã chọn bỏ qua | `TỔNG DS NV`, `Thaco-Cấp thực tế T10`, `HD 3s`, `HD 3s-T10.2026`, `DL TV`, `DL` | Không nhập (có sẵn trong danh sách bỏ qua; tên có hậu tố tháng khác như `HD 3s-T11.2026` vẫn được nhận ra). |
| Sheet ẩn | `Dữ liệu`, `Dữ liệu 3S`, `Sheet1/4/5/6/7/15`, `Thaco Tháng 10`, `DL THACO`, `DL KH`, `3s-12` | Không nhập (bảng làm việc/tra cứu nội bộ). |
| Sheet khổng lồ | `THACO TỔNG T10` (175 MB XML, hơn 1 triệu dòng toàn ô trống có định dạng) | **Không đọc** (giới hạn 12 MB/sheet) để trình duyệt không bị treo. |

5 mảng nhập: **Thaco**, **3S Trí Việt**, **Carpla**, **TST (Hyundai)**, **MMV (Mitsubishi)**. Mảng 3S Hóa dầu (`HD 3s`) do bạn loại nên không có. Tên mảng sửa được ở bước nhập.

## 2. Cấu trúc một sheet tổng hợp

Mỗi sheet có một dòng tiêu đề và các cột (vị trí khác nhau từng sheet; BG nhận theo **tên cột**, không theo vị trí):

| Sheet | Dòng tiêu đề | Tên khách | Mã khách | PT cũ | PT mới | Tháng 1… |
|---|---|---|---|---|---|---|
| Thaco | 4 | B “Khách hàng” (nếu trống lấy cột A “MÃ KH”) | A | C | D | E…P |
| TV 3s | 3 | D “Tên khách hàng” | A “Mã khách hàng” | B | C | E…P |
| Carpla | 3 | A “Khách hàng” (nếu trống lấy cột B “KH”) | B | — | C | D…O |
| TST | 3 | B “Khách hàng” | A “KH” | C | D | E…P |
| MMV | 3 | B “Tên đơn vị” | A “Mã đơn vị” | C | D | E…P |

- **PT mới** = người phụ trách hiện tại (người được ghi nhận doanh số). **PT cũ** = người phụ trách trước khi khách chuyển (có thể là “Công ty giữ lại”). Một khách có thể có 2 dòng nếu đổi người giữa năm (ví dụ BMW LVL: PT cũ Trần Phú Tâm → PT mới Tăng Trung Sơn từ tháng 6).
- Các tháng cũ là số dán cứng; **tháng hiện tại là công thức** lấy từ sheet chi tiết gốc. Cột tên khách, PT trong `TV 3s`/`TST`/`MMV` thường là công thức tra từ sheet `DL…`; mã khách chưa có trong bảng tra cho ô lỗi `#N/A` (BG coi là trống và dùng mã khách thay tên).
- Mỗi sheet có **2 dòng TỔNG**: ở đầu bảng (công thức `SUBTOTAL`, số chuẩn) và ở cuối bảng (số cứng, có thể cũ).
- Có nhiều dòng mẫu trống (riêng `TV 3s` hơn 270 dòng) và ghi chú hướng dẫn ở cuối: BG bỏ qua.

### Bộ lọc Excel và dòng bị ẩn
Sheet `TV 3s` và `Carpla` đang bật **bộ lọc theo cột “PT mới”**, chỉ giữ 11 nhân viên của nhóm. Hàm `SUBTOTAL` bỏ qua dòng bị lọc, nên dòng TỔNG chỉ gồm các dòng đang hiện. Các dòng bị ẩn là của người ngoài nhóm (khoản “Kinh doanh khác” trong `TỔNG DS NV`):
- `TV 3s`: 23 dòng có tiền bị ẩn, **191.300.000 đ** (Vũ Trung Hiếu, Nguyễn Việt An…), cộng khoảng 280 dòng mẫu trống bị ẩn.
- `Carpla`: 4 dòng bị ẩn, **74.096.000 đ**.

**Mặc định BG bỏ qua dòng ẩn** để tổng khớp dòng TỔNG của file và khớp cột “Tổng DS 3S TV” trong `TỔNG DS NV`. Có tùy chọn “Nhập cả các dòng đang bị ẩn”.

## 3. Kết quả đọc file mẫu (tháng 10/2026, mặc định bỏ dòng ẩn)

| Mảng | Số dòng | Doanh số lũy kế (đ) | Đối chiếu dòng TỔNG |
|---|---|---|---|
| Thaco | 171 | 33.449.836.391 | khớp cả 2 dòng TỔNG |
| 3S Trí Việt | 174 | 27.082.090.206 | khớp cả 2 dòng TỔNG |
| Carpla | 10 | 1.674.104.903 | khớp cả 2 dòng TỔNG |
| TST (Hyundai) | 44 | 2.797.198.800 | khớp cả 2 dòng TỔNG |
| MMV (Mitsubishi) | 62 | 330.220.800 | khớp dòng TỔNG đầu bảng; **dòng TỔNG cuối bảng lệch +140.563.200 ở tháng 8** (số cứng cũ chưa cập nhật) |
| **Tổng** | **461** | **65.333.451.100** | 13 người phụ trách (PT mới) |

## 4. Quy trình mỗi tháng
1. Cập nhật file “Tổng hợp bán hàng BG-<tháng>_<năm>” như bạn đang làm.
2. Trong BG: **Nhập dữ liệu** → chọn file. BG tự nhận ra, hiện bảng đối chiếu, so với lần nhập trước (mảng nào, tháng nào đổi số).
3. Kiểm tra rồi **Xác nhận nhập**. File là **số lũy kế từ đầu năm** nên dữ liệu năm đó của các mảng đã chọn được **thay thế hoàn toàn** (nhập lại không bị cộng trùng). Hoàn tác được ngay sau khi nhập.
4. Tên file có dạng `…-10_2026…` thì BG đọc được kỳ báo cáo (tháng 10/2026); nếu không có thì suy ra từ tháng cuối có số liệu.

## 5. Giới hạn đã biết
- Doanh số theo **PT mới**. Việc chia 50/50 giữa PT mới và PT cũ để tính thưởng (cột “DT PT mới/PT cũ” ở sheet chi tiết) chưa được đưa vào; có thể đổi chiều “Nhân viên (PT cũ)” để xem theo PT cũ.
- File không có cột khu vực: BG suy ra tỉnh/thành từ tên khách (tên tỉnh, quận, đường phố). Khách không suy ra được hiện ở “Khác”; dùng **Gán khu vực** ở thanh bộ lọc Tổng quan để gán tay (lưu trong cài đặt).
- Cần file đã được Excel tính lại công thức (giá trị đã lưu). Sheet không phải bảng tổng hợp theo tháng (ví dụ đổi tên cột “PT mới”) sẽ được liệt kê là “không nhập”; báo để bổ sung nhận diện.
