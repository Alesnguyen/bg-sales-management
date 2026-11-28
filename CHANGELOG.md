# Lịch sử phiên bản

## 0.19.0
- **Nhập file “Tổng hợp bán hàng” hằng tháng** (khách hàng × người phụ trách × tháng, theo mảng). BG tự nhận ra file có các bảng tổng hợp (Thaco, TV 3s, Carpla, TST, MMV…), chỉ đọc các sheet đó, bỏ qua sheet chi tiết gốc, bảng tra cứu, sheet ẩn và các sheet bạn đã chọn bỏ qua (TỔNG DS NV, Thaco-Cấp thực tế, HD 3s, DL…). Cấu trúc chi tiết: xem `TONG-HOP-BAN-HANG.md`.
  - Nhận cột theo **tên cột** (Khách hàng, Mã KH, PT cũ, PT mới, Tháng 1…12), nên sheet đổi vị trí cột vẫn đọc được. Tên khách trống thì dùng mã khách; ô lỗi `#N/A` coi là trống; dòng mẫu trống và dòng TỔNG bị bỏ qua.
  - **Tôn trọng bộ lọc Excel**: dòng bị ẩn bởi bộ lọc (nhân viên ngoài nhóm, “Kinh doanh khác”) mặc định không nhập để khớp dòng TỔNG; có tùy chọn nhập cả dòng ẩn và hiện số dòng/số tiền bị ẩn.
  - **Đối chiếu từng sheet** với các dòng TỔNG của file (✓ khớp / ⚠ lệch kèm tháng lệch), so sánh với lần nhập trước (mảng/tháng nào đổi số, kể cả chỉnh sửa tháng cũ), danh sách người phụ trách và 15 dòng lớn nhất để kiểm tra trước khi ghi.
  - Mỗi lần nhập là số **lũy kế từ đầu năm** nên dữ liệu năm đó của các mảng đã chọn được **thay thế** (nhập lại hằng tháng không cộng trùng). Hoàn tác được; tệp sao lưu (v4) gồm cả doanh số bán hàng và bố cục Tổng quan.
  - **Không đọc sheet quá lớn** (giới hạn 12 MB/sheet). File mẫu có một sheet 175 MB (hơn 1 triệu dòng ô trống); trước đây đọc cả workbook sẽ làm treo trình duyệt. Nay mở và phân tích file 21 MB trong khoảng 1 giây. Giới hạn này cũng áp dụng cho các luồng nhập Excel khác.
  - CSDL IndexedDB nâng lên **phiên bản 4**, chỉ **thêm** kho `sales`; dữ liệu cũ giữ nguyên (đã kiểm thử nâng cấp từ v3).
- **Tổng quan tùy chỉnh theo ý người dùng, kiểu Power BI.** Nút **Chỉnh sửa báo cáo**: thêm, xóa, kéo thả sắp xếp, đổi độ rộng (1/4 … toàn dòng), nhân đôi, cấu hình từng biểu đồ (có xem trước trực tiếp), hoặc **Khôi phục mặc định**. Bố cục lưu trong cài đặt và trong tệp sao lưu.
  - **12 loại biểu đồ**: thẻ chỉ số, đồng hồ đo, cột, cột chồng, thanh ngang xếp hạng, đường, vùng, vòng, tròn, treemap, bảng/ma trận, bản đồ khu vực (63 tỉnh/thành, tô màu theo giá trị).
  - **Nguồn dữ liệu**: “Doanh số bán hàng” (chiều: tháng/quý/năm, mảng, nhân viên PT mới/PT cũ, khách hàng, khu vực) và “Khách hàng & KPI” từ Excel cá nhân (khu vực, khách hàng, tình trạng; đại lượng doanh số, số khách, mục tiêu 2026, % hoàn thành).
  - **Mẫu báo cáo** thêm nhiều biểu đồ cùng lúc: Điều hành doanh số bán hàng, Doanh số theo nhân viên, Doanh số theo mảng, Doanh số theo khu vực, Khách hàng & KPI. Sau khi nhập doanh số có nút “Thêm báo cáo doanh số vào Tổng quan”.
  - **Bộ lọc báo cáo** (Năm, Mảng, Nhân viên, Khu vực) và **lọc chéo**: bấm vào cột, lát cắt, ô treemap, dòng bảng hay một tỉnh trên bản đồ để lọc các biểu đồ còn lại; có thẻ bỏ lọc.
  - Các mục có sẵn của Tổng quan (KPI, bản đồ khách hàng, tiến độ khu vực, việc cần theo dõi, doanh số theo tháng, Top 5, theo quý, ghi chú) giữ nguyên và cũng ẩn/hiện/sắp xếp/đổi cỡ được; mặc định Tổng quan không thay đổi so với trước.
  - Biểu đồ xếp hạng và treemap không gộp nhóm “Khác” để không lấn át các nhóm đứng đầu; biểu đồ vòng/tròn và bảng vẫn có “Khác” để tổng khớp.
- **Khu vực khách hàng**: bổ sung từ điển địa danh (quận, đường phố, thị xã…) cho việc đoán khu vực từ tên khách (ví dụ “Mazda Giải Phóng”, “Kia Yên Lạc”, “Toyota Việt Trì”); quy tắc tên tỉnh vẫn ưu tiên hơn. Khách chưa đoán được gán tay ở **Gán khu vực** (Tổng quan), lưu trong cài đặt.
- Kiểm thử: `node tests/sales-import.test.js`, `node tests/dash-core.test.js`, `python3 tools/smoke_test_sales.py [file.xlsx]` (đáp án đúng tính độc lập bằng Python, chạy được với file thật “Tổng hợp bán hàng BG-10_2026”).
- Đây là thay đổi chỉ ở giao diện (`src/*`), có thể phát hành dạng cập nhật giao diện; không đổi `main.js`, `amis*.js`.

## 0.18.2
- **Sửa lỗi “Phản hồi lấy token không có trường access token” khi kết nối MISA.** Nguyên nhân khả dĩ nhất: BG gọi địa chỉ lấy từ file đặc tả (`developer.misa.vn/apis/amiscrm/v1`), địa chỉ này trả về một trang web (HTTP 200) chứ không phải API. Nay địa chỉ mặc định là địa chỉ API ghi trong tài liệu chính thức của MISA CRM (`https://amisapp.misa.vn/crm/gc/api/public/api/v2`; lấy token bằng `POST …/Account` với `client_id` = AppID và `client_secret` = Mã bảo mật; gọi dữ liệu với `Authorization` và `Clientid` = AppID).
- **Thông báo lỗi nói rõ MISA đã trả lời gì**: mã HTTP, loại nội dung, các khóa JSON hoặc vài chữ đầu của trang trả về (đã che khóa/token). Lỗi chuyển hướng (sai địa chỉ) được phân biệt với lỗi mất mạng.
- **Nút “Tự dò cách kết nối”**: thử lần lượt các địa chỉ chính thức của MISA × (có/không gửi API Key) × 3 cách gửi token (`Authorization: Bearer`, `Authorization` không có Bearer, `X-MISA-AccessToken`), cách nào đọc được danh sách đơn hàng thì ghi nhớ. Có bảng chi tiết từng lần thử (không chứa khóa bí mật). Mục **Nâng cao** cho chỉnh tay địa chỉ API (chỉ https và `*.misa.vn`), cách gửi token và việc gửi kèm API Key.
- **“Kiểm tra kết nối” kiểm tra đủ cả hai bước**: lấy token và đọc thử 1 đơn hàng (trước đây chỉ lấy token).
- Gõ thông tin mới nhưng chưa bấm “Lưu thông tin” rồi bấm “Kiểm tra kết nối”/“Tự dò”/“Xem cấu trúc phản hồi” thì BG tự lưu trước, không còn kiểm tra bằng giá trị cũ.
- Thông báo trạng thái ở màn Kết nối không mất khi đồng bộ nền vẽ lại màn hình.
- Đây là thay đổi ở phần lõi (`amis.js`, `main.js`, `preload.js`): **cần phát hành bộ cài**, không chỉ cập nhật giao diện. Kiểm thử: `node tests/amis-client.test.js` (MISA giả lập nhiều tình huống), `python3 tools/smoke_test_amis.py`.

## 0.18.1
- **Nhập dữ liệu: hỗ trợ file dạng “mỗi năm một sheet, mỗi khách 2 dòng KH/DS”** (ví dụ file “Doanh_số_BG_Ngọc”: Sheet1 = 2026, Sheet2 = 2025; mỗi khách có một dòng KH là kế hoạch từng tháng và một dòng DS là doanh số thực từng tháng, tên khách ở ô gộp 2 dòng, dòng TỔNG ở cuối). BG đọc **cả 2 sheet** và gộp thành một danh sách khách theo đúng mẫu gốc:
  - Dòng DS năm 2025 → cột 2025 của từng tháng và DS thực 2025; dòng DS năm 2026 → cột 2026 của từng tháng, DS thực 2026 và doanh số từng quý; tổng dòng KH 2026 → Target 2026; mục tiêu từng quý 2026 = tổng dòng KH của các khách (tùy chọn, tắt được).
  - Năm của mỗi sheet được nhận từ tiêu đề (“…TỪNG KH 2026”), rồi nhãn dòng tổng (“TỔNG DS 2026”), rồi tên sheet; **không** dùng các nhãn cũ sai như “Tổng chỉ tiêu cả năm 2024”. Có ô chọn lại năm hoặc “Bỏ qua sheet này”.
  - Khách cùng tên ở 2 sheet được gộp thành một khách. Khách **khác tên** giữa các năm (vd “Toyota LS/Hà Nam” 2026 và “Toyota Lạng Sơn” 2025) **không tự ghép**; BG liệt kê các khách chỉ có ở sheet năm cũ, cho chọn ghép vào khách nào ở sheet năm mới, và gợi ý (tên gần giống hoặc cùng kế hoạch cả năm) với nút “Áp dụng gợi ý”.
  - Đối chiếu tổng từng sheet với dòng TỔNG của chính file (cả DS và KH). Doanh số âm (trả hàng/điều chỉnh) được giữ nguyên và liệt kê. Có tùy chọn thêm/không thêm khách chỉ có ở sheet năm cũ, và chỉnh lại cột tên, cột KH/DS, từng tháng.
  - Người phụ trách được đoán từ tên file bỏ các từ chung (“Doanh_số_BG_Ngọc” → “Ngọc”).
  - Lưu ý: file này chỉ có kế hoạch từng tháng cho từng khách, mà BG không có trường mục tiêu theo tháng cho từng khách nên chỉ giữ tổng cả năm (Target 2026) và tổng từng quý.
- Dạng cột (file “Linh_2026”) hoạt động như 0.18.0; BG tự chọn đúng dạng.
- Kiểm thử: `python3 tools/smoke_test_convert_blocks.py [file.xlsx]` (đáp án đúng tính độc lập bằng Python) và `node tests/xlsx-convert.test.js`.
- Đây là thay đổi chỉ ở giao diện (`src/xlsx-convert.js`, `src/app.js`), có thể phát hành dạng cập nhật giao diện.

## 0.18.0
- **Nhập dữ liệu: tự phân tích và chuyển đổi file Excel của người khác về mẫu gốc.** File đúng mẫu gốc (sheet “DOANH SỐ KH 2026” có dòng PTKD) vẫn được đọc trực tiếp như trước. File có bố cục khác (ví dụ file của Linh: cột tự đặt tên, tháng và quý xen kẽ, khu vực ở sheet khác, ô gộp…) không còn bị báo lỗi mà được BG tự phân tích:
  - Tìm sheet dữ liệu và dòng tiêu đề (kể cả tiêu đề nằm trên 2 dòng), nhận diện cột **theo tên cột, không theo vị trí**: Tên khách hàng, DS thực 2025, Target 2026, DS thực 2026, từng tháng, từng quý (bỏ qua các cột TB, % đạt, DS 2024, cột Tổng).
  - Mục tiêu từng quý lấy từ số nằm phía trên nhãn “Quý n”; khu vực lấy từ sheet khu vực (kể cả ô gộp theo khu); người phụ trách đoán từ tên file (sửa được).
  - Quý bỏ trống trong file thì BG tính từ các tháng. Khách xuất hiện nhiều dòng (trùng tên) được **cộng gộp** (hoặc chỉ giữ dòng đầu, tùy chọn). DS 2025 / Target 2026 còn trống ở sheet chính được bổ sung từ sheet tham chiếu (tùy chọn); số liệu hai sheet khác nhau thì giữ số ở sheet chính và liệt kê để kiểm tra. Có thể thêm cả khách chỉ có ở sheet khu vực.
  - **Đối chiếu tổng** với dòng TỔNG của chính file (DS 2025, Target 2026, DS 2026) và báo khớp/lệch trước khi ghi.
  - Có bảng cột đã nhận diện cho phép **chỉnh lại từng cột** (kể cả từng tháng, từng quý) nếu file lạ; kết quả xem trước cập nhật ngay. Chưa xác nhận thì chưa ghi gì; việc ghi vẫn là một giao dịch và hoàn tác được như cũ.
  - Nút **Tải file đã chuyển đổi (.xlsx, đúng mẫu gốc)**: tạo file đúng cấu trúc mà BG đọc (sheet “DOANH SỐ KH 2026”, dòng PTKD, người phụ trách và mục tiêu quý ở dòng kế, quý ở cột I/K/M/O, tháng ở cột Q… ). File này lần sau được đọc trực tiếp, nhập lại cho kết quả “Không đổi” 100%.
  - Khu vực được lưu thêm ở một cột phụ có tiêu đề “KHU VỰC (BG)” (cột AP, xa các cột của mẫu gốc); BG chỉ đọc cột này khi đúng tiêu đề đó, nên không ảnh hưởng file mẫu gốc cũ.
  - Phần ghi chú trên Tổng quan hiện “(tự chuyển đổi)” cho lần nhập này. Nếu file không có mục tiêu quý, BG giữ mục tiêu quý đang có.
- Kiểm thử: `node tests/xlsx-convert.test.js` và `python3 tools/smoke_test_convert.py [file.xlsx]` (đáp án đúng tính độc lập bằng Python; chạy cả với file thật “Linh_2026”).
- Đây là thay đổi chỉ ở giao diện (`src/xlsx-convert.js`, `src/app.js`, `src/body.html`, `src/extra.css`), có thể phát hành dạng cập nhật giao diện.

## 0.17.1
- **Trang Khách hàng: ô tích chọn từng khách và Tổng cộng theo khách được chọn.** Mỗi dòng khách hàng có một ô tích ở đầu cột “Khách hàng”; tích 1 hoặc nhiều khách thì dòng **Tổng cộng** ở cuối bảng chỉ cộng các khách đã tích (Thực tế 2025, Mục tiêu 2026, Thực tế 2026, Tiến độ, doanh số từng quý và từng tháng, KPI tháng). Ví dụ tích Kia Bắc Ninh và Thaco Phạm Văn Đồng thì chỉ hiện tổng của hai khách này. Dòng tổng ghi rõ “Tổng cộng (đã chọn)” và “N khách hàng được chọn”; không tích khách nào thì Tổng cộng giữ nguyên như cũ (theo danh sách đang hiển thị).
- Ô tích ở tiêu đề cột để chọn / bỏ chọn tất cả khách đang hiển thị (đang theo bộ lọc/tìm kiếm); nút **Bỏ chọn** ngay trong dòng Tổng cộng. Dòng được chọn được tô nổi bật; phần đếm dưới bảng hiện thêm “Đã chọn N”.
- Lựa chọn được giữ khi tìm kiếm, lọc khu vực, đổi cách sắp xếp, đổi cột hiển thị và khi mở rồi quay lại từ hồ sơ khách hàng. Khách đã tích nhưng đang bị bộ lọc ẩn vẫn được cộng và có ghi chú “N đang bị lọc ẩn”. Lựa chọn chỉ lưu trong phiên làm việc, không ghi vào dữ liệu hay tệp sao lưu.
- Bấm vào ô tích không mở hồ sơ khách; bấm vào tên/dòng khách vẫn mở như cũ. Tích được bằng phím cách.
- Cột “Khách hàng” rộng thêm 32px để chứa ô tích; 5 cột cố định còn lại dịch tương ứng, vẫn cố định khi cuộn ngang.
- Đây là thay đổi chỉ ở giao diện (`src/app.js`, `src/extra.css`), có thể phát hành dạng cập nhật giao diện. Kiểm thử: `python3 tools/smoke_test_select.py`.

## 0.17.0
- **Đơn Ký gửi chưa ghi nhận doanh số.** Kinh doanh đánh dấu Ký gửi ngay trên AMIS; BG chỉ đọc cờ đó. Đơn Ký gửi vẫn được lưu trong sổ đơn (hiện nhãn “Ký gửi (chưa ghi nhận)”) nhưng không cộng vào doanh số. Khi kinh doanh bỏ đánh dấu Ký gửi trên AMIS, lần đồng bộ sau BG tự cộng; đánh dấu lại thì BG tự đảo. Đơn Ký gửi cũng không được tính vào số đơn hợp lệ của khách đang chờ xác nhận. Cách nhận biết do bạn chọn: chọn trường Ký gửi trong bảng ánh xạ rồi tích các giá trị nghĩa là Ký gửi (vd: true hoặc “Ký gửi”); giá trị để trống được xem là không ký gửi.
- **Xác nhận tên kinh doanh để lấy đúng đơn hàng.** Khóa API do MISA cấp cho ứng dụng (không phải cho từng người) nên có thể đọc được đơn của cả nhóm. BG chỉ lấy và lưu đơn của các tên kinh doanh bạn đã xác nhận; đơn của người khác không được lưu vào BG. Cách làm: chọn trường “Nhân viên kinh doanh” trong bảng ánh xạ, bấm **Quét tên kinh doanh & giá trị Ký gửi** để BG liệt kê các tên thật đang có trên AMIS (kèm số đơn), rồi tích đúng tên của bạn. Chưa xác nhận tên thì **không** đồng bộ. Tên so khớp không phân biệt hoa/thường và dấu. Có thể tích nhiều tên (nếu AMIS ghi nhiều cách) hoặc thêm tên bằng tay.
- Đơn đổi người phụ trách sang kinh doanh khác thì doanh số đã cộng được gỡ; đổi lại thì cộng lại. Đổi tên kinh doanh hoặc trường ánh xạ thì BG tự đọc lại toàn bộ từ AMIS (vì sổ đơn chưa có đơn của người mới).
- Đơn đã lưu từ bản trước (chưa có thông tin người phụ trách) được giữ nguyên cho đến lần đọc lại toàn bộ đầu tiên, nên nâng cấp không làm doanh số nhảy tạm thời.
- Trang AMIS CRM: cột “Kinh doanh” và nhãn “Kinh doanh khác”/“Ký gửi” trong sổ đơn, dòng “Đang lấy đơn của: …” ở đầu trang; cấu hình đang sửa dở không bị mất khi đồng bộ nền chạy xong.
- Đây là thay đổi ở phần lõi (`amis-core.js`, `amis.js`): cần phát hành bộ cài, không chỉ cập nhật giao diện. Không đổi cấu trúc IndexedDB (vẫn phiên bản 3).

## 0.16.5
- Tích hợp AMIS CRM (một chiều AMIS → BG), theo “Đề xuất tích hợp BG – AMIS CRM v1.0”. Trang mới **AMIS CRM** ở menu trái (phím tắt Alt + 6) gồm 4 mục: **Chờ xác nhận**, **Đơn hàng**, **Nhật ký**, **Kết nối & cấu hình**.
- Chỉ đọc tổng giá trị đơn hàng **trước thuế** từ SaleOrders; không ghi ngược lên AMIS. Tự đồng bộ khi BG đang mở (5 / 10 / 15 / 30 / 60 phút, đồng bộ gia tăng theo ngày sửa đổi, lùi 1 giờ để không sót), có nút “Đồng bộ ngay” và “Đồng bộ lại toàn bộ”. Mất mạng thì báo “Chờ kết nối mạng” và tự chạy lại khi có mạng; dữ liệu cũ không bị ảnh hưởng.
- Khách hàng đã có trong BG: tự ghép khi tên công ty trùng chính xác (không phân biệt hoa/thường, dấu, dấu câu) và chỉ có đúng một kết quả; doanh số được cộng vào đúng tháng/quý/năm của khách. Khách chưa có hoặc tên chỉ gần giống: vào danh sách **Chờ xác nhận**, chưa cộng doanh số. Mỗi khách có 3 thao tác: **Đồng ý thêm** (tạo hồ sơ chỉ có Tên công ty + Mã khách hàng AMIS, rồi cộng toàn bộ đơn hợp lệ đang chờ), **Ghép với khách có sẵn** (gợi ý tên gần giống), **Bỏ qua** (có thể khôi phục).
- Không cộng trùng: mỗi đơn AMIS là một dòng trong sổ đơn (khóa = ID đơn). Đơn gửi lại thì bỏ qua; đơn sửa tiền/ngày/trạng thái hoặc bị hủy thì doanh số được tính lại đúng phần chênh lệch. Xử lý nhiều lần cho cùng kết quả.
- Tránh trùng với Excel: chỉ ghi nhận đơn từ “ngày bắt đầu ghi nhận” (mặc định 01/01/2026). Doanh số AMIS lưu riêng theo từng tháng (trường `amisAdd` của khách) nên khi **nhập lại Excel** hoặc **khôi phục sao lưu**, phần AMIS tự được cộng lại lên trên số mới, không mất và không nhân đôi.
- Không đoán tên trường MISA: bảng ánh xạ trường do người dùng chọn. Nút “Xem cấu trúc phản hồi SaleOrders” đọc vài đơn mẫu và liệt kê trường thật để chọn; trạng thái đơn được tính doanh số cũng chọn từ các trạng thái thực tế thấy trong AMIS.
- Bảo mật: API Key, Client ID, Client Secret được mã hóa bằng Windows (safeStorage) và chỉ nằm ở tiến trình chính của Electron; không có trong IndexedDB, tệp sao lưu, nhật ký hay thông báo lỗi. Chỉ gọi tên miền MISA cho phép, bắt buộc https, không theo chuyển hướng. Máy không mã hóa được thì không lưu khóa.
- Dữ liệu: IndexedDB nâng lên phiên bản 3, chỉ **thêm** 5 kho (amisOrders, amisLinks, amisPending, amisLogs, amisState); không đổi/không xóa dữ liệu cũ. Tệp sao lưu (v3) gồm sổ đơn, liên kết, danh sách chờ, nhật ký, cấu hình; đọc được cả tệp sao lưu cũ. Thêm tùy chọn thông báo “AMIS” ở chuông (khách chờ xác nhận, lỗi đồng bộ).
- Tổng quan, “Doanh số theo quý”: khách chỉ có số quý nhập tay (không có số tháng) mà phát sinh đơn AMIS trong quý vẫn giữ số quý nhập tay cộng phần AMIS.
- Mã mới: `amis-core.js` (nghiệp vụ, dùng chung và có kiểm thử), `amis.js` (kết nối MISA ở tiến trình chính), `src/amis-ui.js` (giao diện). Kiểm thử: `node tests/amis-core.test.js`, `node tests/amis-client.test.js`, `python3 tools/smoke_test_amis.py`. Xem `AMIS-INTEGRATION.md`.

- Cập nhật nhẹ và nhanh: từ bản này, các bản chỉ đổi giao diện được tải riêng (vài trăm KB, nén còn khoảng 100 KB) thay vì cả bộ cài khoảng 90 MB. Có bản mới thì tự tải ngầm, bấm “Khởi động lại” là dùng ngay (khoảng 1 giây, có sao lưu như khi đóng ứng dụng), không phải cài đặt lại; nếu không bấm thì lần mở sau tự dùng bản mới. Giao diện tải về được kiểm tra kích thước và mã SHA-512; không chạy được thì tự quay về giao diện đi kèm bộ cài.
- Bộ cài đầy đủ chỉ còn cần khi đổi phần lõi (Electron, main.js, amis.js, amis-core.js...). Khi đó cài ngầm không hiện cửa sổ, tự mở lại ứng dụng; đóng ứng dụng cũng tự cài. Bộ cài tên cố định BG-Sales-Management-Setup-<phiên bản>.exe, bật tải chênh lệch (blockmap). Quy trình phát hành tự nhận biết lần này đổi lõi hay chỉ đổi giao diện; xem PHAT-HANH-RIENG-TU.md.
- Bản 0.16.5 là lần cuối phải tải bộ cài đầy đủ để bắt đầu dùng cách cập nhật nhẹ. (Số 0.16.0 trước đó trùng giữa hai nhánh nên gộp thành 0.16.5.)

## 0.15.1
- Tổng quan, “Doanh số theo quý”: cột 2026 trước đây lấy số quý nhập sẵn (và khi chọn nhiều khách chỉ lấy số của khách đầu tiên) nên lệch với cột 2025 và với biểu đồ theo tháng. Nay cả 2025 và 2026 đều cộng từ số liệu từng tháng của đúng các khách đang được chọn (một khách, nhiều khách, một khu vực hay tất cả). Khách nào chưa có số tháng trong quý đó thì dùng số quý đã nhập. Bảng “Chi tiết theo quý” đổi theo.

## 0.15.0
- Tổng quan: bộ lọc khách hàng đổi thành danh sách có ô tích, chọn được nhiều khách cùng lúc, kể cả khác khu vực. Có ô tìm kiếm, “Chọn tất cả đang hiện”, “Bỏ chọn tất cả”. Khi chọn từ 2 khách trở lên, thẻ chỉ số, biểu đồ tháng/quý, bảng quý, Top 5 (khách đã chọn tô vàng kèm thứ hạng), việc cần theo dõi và bản đồ đều lấy số liệu gộp của các khách đã chọn. Phía trên có thẻ liệt kê các khách đang xem (bấm ✕ để bỏ từng khách) và các sản phẩm đang chạy gộp lại. Đang lọc một khu vực thì danh sách chỉ hiện khách thuộc khu vực đó.

## 0.14.0
- Sửa khách hàng: các ô doanh số (tổng năm, theo quý, theo tháng) nhập được bằng công thức, dùng + - * / và dấu ngoặc, ví dụ 100.000.000+50.000.000. Khi rời ô hoặc nhấn Enter, ô hiện tổng; trong lúc gõ có dòng xem trước kết quả. Công thức được nhớ cùng khách hàng: bấm lại vào ô sẽ thấy công thức để thêm đơn mới (ô có vạch vàng bên trái). Công thức sai thì báo lỗi và không cho lưu. Các form khác không đổi.

## 0.13.0
- SaleBoots: một chương trình có thể áp dụng chung cho nhiều khách hàng. Ở form chương trình, mục “Gộp thêm khách hàng” cho chọn thêm khách; doanh số 2025 và từng tháng của các khách được cộng dồn thành một dòng trên tờ đề xuất. Tên ghi trên tờ tự lấy phần chung của các khách (VD: “Kia Bắc Ninh” từ “Kia Bắc Ninh (CÔNG TY…)” và “Kia Bắc Ninh - CS Từ Sơn (CÔNG TY…)”), có thể sửa lại. Chương trình gộp hiện ở trang sửa của từng khách trong nhóm.
- SaleBoots: thêm ô “Phụ trách kinh doanh”. Tên nhập một lần, lưu trong ứng dụng, hiện dưới tiêu đề tờ đề xuất Excel (chữ in hoa) thay cho tên cố định trước đây.
- Tờ đề xuất Excel: thêm dòng “Ghi chú: …” ngay dưới dòng Thưởng. Mặc định là “Doanh số tính theo hóa đơn xuất thực tế”, sửa được riêng cho từng chương trình.

## 0.12.0
- Sửa khách hàng: thêm mục “Các sản phẩm đang chạy” dạng thẻ (tags) giống Notion. Gõ tên sản phẩm rồi Enter (hoặc dấu phẩy) để thêm; sản phẩm đã nhập ở bất kỳ khách hàng nào sẽ hiện sẵn để bấm chọn, kèm số khách đang dùng; gõ dở sẽ gợi ý, không có thì “Tạo mới”. Bỏ thẻ bằng nút ✕ hoặc phím Backspace. Tên trùng (khác hoa thường, khác dấu) được gộp về một thẻ.
- Khách hàng: ô tìm kiếm tìm được cả theo sản phẩm. Nhập lại file Excel không làm mất thẻ sản phẩm đã nhập tay.
- Tổng quan: thêm bộ lọc khách hàng cạnh bộ lọc khu vực. Khi chọn một khách hàng, các thẻ chỉ số, biểu đồ doanh số theo tháng, theo quý, bảng chi tiết quý, Top 5 (hiện thứ hạng của khách) và danh sách việc cần theo dõi đều tính riêng cho khách đó. Có thẻ thông tin khách hàng kèm các sản phẩm đang chạy, nút “Sửa khách hàng” và “Bỏ lọc khách hàng”. Bản đồ và thanh theo khu vực giữ nguyên toàn bộ để làm bối cảnh, tỉnh của khách được tô sáng.

## 0.11.2
- Tổng quan: khi chọn tỉnh trên bản đồ hoặc lọc theo khu vực, thẻ “Mục tiêu doanh số năm 2026” lấy đúng tổng cột “Mục tiêu 2026” của các khách hàng ở khu vực đó (trang Khách hàng), không còn chia KPI cả năm theo tỷ trọng. Thẻ “Tiến độ mục tiêu” tính theo số này. Khi xem Tất cả khu vực vẫn dùng KPI cả năm do bạn đặt.
- Tổng quan: thanh “Tiến độ theo khu vực” so thực tế với tổng mục tiêu 2026 của khách hàng trong từng khu vực. Bảng theo quý không có mục tiêu quý khi đang lọc một khu vực.

## 0.11.1
- Khách hàng: KPI 2026 từng tháng là MỘT con số cho cả tháng do bạn tự nhập, không phải KPI từng khách hàng. Nhập ngay ở ô KPI 2026 của hàng Tổng cộng (bấm vào ô; gõ 700000000, 700tr hoặc 1,2 tỷ; Enter hoặc Tab sang tháng kế; Esc hủy) hoặc ở nút “KPI từng tháng…” (nhập cả 12 tháng, có tổng và so với KPI cả năm ở Tổng quan).
- Khách hàng: mỗi khách hàng hiện % doanh số 2026 của tháng so với KPI tháng đã đặt (khách đóng góp bao nhiêu % vào KPI), có thanh tiến độ như cột Tiến độ. Hàng Tổng cộng hiện KPI tháng và % đạt của cả tháng. Cột KPI sắp xếp được theo %.
- Bỏ ô KPI từng khách trong trang sửa khách hàng.
- Giữ nguyên: hàng Tổng cộng cộng doanh số 2025, 2026 từng tháng; ẩn hiện cột KPI và hàng Tổng cộng trong “Chọn cột hiển thị”.

## 0.11.0
- Khách hàng: thêm cột “KPI 2026” cho từng tháng, nhập tay. Bấm vào ô để nhập (gõ 120000000, 120tr hoặc 1,5 tỷ), Enter lưu và xuống dòng, Tab sang tháng kế, Esc hủy, để trống để xóa. Có thể nhập cả trong trang sửa khách hàng (kèm tổng KPI 12 tháng và cảnh báo nếu lệch ô Mục tiêu 2026). Có thể sắp xếp theo cột KPI.
- Khách hàng: thêm hàng “Tổng cộng” cố định ở cuối bảng, cộng doanh số 2025, 2026 và KPI 2026 của từng tháng (và các cột khác) cho các khách hàng đang hiển thị theo bộ lọc.
- Khách hàng: hai mục mới trong “Chọn cột hiển thị” để ẩn hiện cột KPI 2026 và hàng Tổng cộng.
- Nhập lại file Excel không làm mất KPI đã nhập tay.

## 0.10.1
- Tờ đề xuất Excel (SaleBoots): chữ ký Tổng Giám Đốc, Kế toán, Phụ trách phòng BG, Phụ trách kinh doanh chia 4 khối đều nhau, căn giữa, cách đều trên cùng một dòng. Độ rộng cột bảng được cân lại cho khớp.

## 0.10.0
- SaleBoots: chọn kỳ chương trình theo tháng (nút T1–T12 và Quý 1–4, tự đồng bộ ngày bắt đầu, kết thúc), có ô tên kỳ ghi trên tờ đề xuất (tự tạo “Quý 4”, “T10, T11, T12”, sửa tay được).
- SaleBoots: đề xuất hai mức thưởng (Mức 1, Mức 2: mục tiêu doanh số cả kỳ và tiền thưởng), tự tính trung bình mỗi tháng.
- SaleBoots: xem trước tờ đề xuất và nút “Xuất đề xuất Excel” theo mẫu có token. Các cột tháng là doanh số thực tế của 6 tháng liền trước tháng đầu tiên của chương trình (Quý 4 thì hiện T4 đến T9), cột Tổng là tổng 6 tháng đó.

## 0.9.9
- Tổng quan: hiệu ứng chỉ chạy khi vào trang (mở ứng dụng hoặc quay lại từ trang khác). Bấm vào tỉnh trên bản đồ, đổi khu vực lọc, sửa KPI hay đổi tab không còn chạy lại hiệu ứng.

## 0.9.8
- Tổng quan: bỏ hiệu ứng sóng và nháy viền ở bản đồ (bản đồ chỉ mờ dần nhẹ). Viền tỉnh khi rê chuột, chọn, focus mảnh và nhẹ hơn.
- Tổng quan: hiệu ứng chạy theo từng phần tử đúng lúc cuộn tới (thẻ chỉ số, bản đồ, vành khuyên, từng dòng bảng, từng thanh, biểu đồ), không còn chạy cùng lúc khi vào trang. Phần đã hiện không chạy lại khi cuộn ngược.

## 0.9.7
- Tổng quan: thêm animation cho các biểu đồ. Thẻ chỉ số nảy lên và số đếm tăng dần; bản đồ hiện dần từ Bắc vào Nam rồi các tỉnh có khách hàng nháy viền; vành khuyên vẽ nối tiếp; thanh tiến độ chạy dài kèm vệt sáng; biểu đồ đường lộ dần kèm vùng tô; biểu đồ cột quý mọc lên; bảng và danh sách trượt vào.
- Hiệu ứng chỉ bắt đầu khi thẻ cuộn vào tầm nhìn, chỉ chạy khi vào trang, đổi khu vực lọc hoặc số liệu thay đổi (không chạy lại khi đổi tab, rê chuột). Thêm hiệu ứng khi rê chuột vào thẻ, thanh, cung vành khuyên, cột và điểm. Tự tắt khi Windows bật “giảm chuyển động”.

## 0.9.6
- Sửa lỗi ở Lịch làm việc: sau khi xóa một công việc, ô “Nội dung” khi thêm hoặc sửa công việc không gõ được (chữ gõ lạc ra góc trái màn hình). Nguyên nhân là hộp thoại xác nhận gốc của hệ điều hành; nay mọi xác nhận (xóa công việc, xóa chương trình, rời trang khi chưa lưu, khôi phục sao lưu, xóa toàn bộ dữ liệu) dùng hộp thoại ngay trong ứng dụng.
- Tổng quan: biểu tượng của thẻ “Bản đồ khách hàng theo khu vực” là icon ghim vị trí rõ ràng.

## 0.9.5
- Tổng quan: thẻ “Bản đồ khách hàng theo khu vực” bố cục lại cho dễ dùng: bản đồ 63 tỉnh, thành lớn bên trái; bên phải là vành khuyên tỷ lệ doanh số và danh sách khu vực có tab (Tất cả, Đang hoạt động, Cần theo dõi). Rê chuột sáng tỉnh, bấm tỉnh để lọc Tổng quan, có nút bỏ lọc.
- Tổng quan: bỏ 4 thẻ số liệu trùng lặp trong thẻ bản đồ.
- Tổng quan: “Mục tiêu doanh số năm” chỉnh tay, gồm cả KPI từng quý (nhập đủ 4 quý thì KPI năm tự bằng tổng; có nút Chia đều). Tiến độ, biểu đồ và bảng quý tính theo KPI này. Nút “Chỉnh KPI quý” ngay trên bảng quý.
- Tổng quan: “Top 5 khách hàng 2026” hiển thị lại: số thứ tự, tên dài tối đa 2 dòng, số tiền không ngắt dòng, tự co giãn theo độ rộng khung.
- Khách hàng: nhận diện khu vực từ tên cho cả 63 tỉnh, thành khi nhập Excel.
- Sửa lỗi logo không hiển thị: logo được nhúng thẳng vào ứng dụng.

## 0.9.2
- **Sửa cập nhật tự động:** bản phát hành trước thiếu file cài và `latest.yml` nên ứng dụng báo "chưa có thông tin bản cập nhật". Quy trình build nay tự đăng đủ file cài, `latest.yml` và blockmap lên kho phát hành, kèm ghi chú lấy từ CHANGELOG, và tự bổ sung nếu một bản đã đăng bị thiếu file.
- Ứng dụng kiểm tra bản mới khi mở và 6 giờ một lần; bấm "Kiểm tra cập nhật" hiện ngay phiên bản mới và nội dung "Có gì mới"; tự tải về và hiện nút "Khởi động lại để cập nhật".
- **Chuông thông báo** cạnh nút sáng/tối: huy hiệu số chưa đọc; bảng thông báo có nhóm Mới / Đã xem, nút hành động, ẩn từng thông báo, "Đánh dấu đã đọc", đóng bằng Esc, đọc được bằng trình đọc màn hình. Loại thông báo: bản cập nhật, công việc trễ hạn và công việc hôm nay, SaleBoots sắp kết thúc hoặc chậm tiến độ, nhắc sao lưu và lỗi sao lưu. Bật/tắt từng loại ở Cài đặt.

## 0.9.1
- Sửa lỗi ô số tiền: khi gõ hoặc xóa, ứng dụng không còn tự chèn dấu chấm và đổi nội dung ô (có thể xung đột với bộ gõ tiếng Việt, làm chữ số "5" tự xuất hiện). Nay ô giữ nguyên khi đang gõ; dòng gợi ý bên dưới hiện ngay số đầy đủ có dấu chấm (= 500.000.000 ≈ 500 triệu); rời ô thì ô được định dạng. Chặn chữ và ký tự lạ; dán số có dấu chấm vẫn đúng.
- Sửa lỗi tính SaleBoots đang chạy: trước đây "Cùng kỳ 2025" lấy cả thời gian chương trình trong khi "Thực đạt" mới có đến hôm nay, nên Doanh số tăng thêm và Tăng trưởng bị âm sai. Nay chương trình đang chạy chỉ so sánh phần đã diễn ra với đúng khoảng thời gian đó của 2025.
- Thêm giải thích: chú thích khi rê chuột, dòng thông báo khoảng thời gian đang so sánh, và mục "Cách tính các con số này" kèm số liệu thật.

## 0.9.0
- **SaleBoots** (chương trình thúc đẩy doanh số), mục con của Khách hàng: chỉ hiện ở thanh bên khi đang ở Khách hàng, được viền (không tô vàng) khi mở. Mỗi chương trình gắn với một khách hàng; trang khách hàng liệt kê các chương trình đã gắn và thêm nhanh chương trình mới.
- Tự tính thực đạt từ số liệu tháng của khách hàng (tháng chưa đủ ngày chia theo tỉ lệ ngày), so với cùng kỳ 2025, tỉ lệ đạt mục tiêu, tiến độ so với thời gian, hiệu quả ngân sách; cảnh báo trùng thời gian, chi vượt ngân sách, thiếu số liệu. Trạng thái tự động theo ngày (sắp diễn ra, đang chạy, đạt hoặc chưa đạt mục tiêu), hoặc tạm dừng / hủy.
- Tổng quan: SaleBoots sắp kết thúc trong 7 ngày xuất hiện ở "Việc cần theo dõi". Sao lưu và khôi phục có cả SaleBoots (cơ sở dữ liệu nâng lên phiên bản 2, tự nâng cấp, dữ liệu cũ được giữ).
- **Sao lưu tự động** (bản cài Windows): lưu vào Tài liệu\BG Sales Management\Sao lưu khi mở ứng dụng, vài phút sau khi có thay đổi và khi đóng ứng dụng; giữ 30 bản; khôi phục từ danh sách trong Cài đặt; không ghi thừa khi dữ liệu không đổi.
- Cập nhật khi kho mã nguồn Private: phát hành sang kho công khai riêng (xem `PHAT-HANH-RIENG-TU.md`).
- Sửa: đổi cột hiển thị ở bảng khách hàng nay phản hồi ngay.

## 0.8.0
- Bảng khách hàng: bấm tiêu đề cột để sắp xếp (tăng/giảm, có `aria-sort`); chọn cột hiển thị (tất cả, chỉ quý, chỉ tháng, ẩn năm 2025, hoặc chọn từng tháng), được ghi nhớ; nút "Tới tháng này".
- Hoàn tác (nút trên thông báo hoặc Ctrl+Z) cho: lưu/lưu trữ khách hàng, thêm/sửa/xóa công việc, nhập Excel.
- Báo lỗi ngay dưới từng ô nhập (có `aria-invalid`, `role="alert"`); cảnh báo mềm khi tổng 12 tháng khác ô tổng; cảnh báo khi đóng ứng dụng lúc còn thay đổi chưa lưu.
- Trợ năng: liên kết "Bỏ qua điều hướng", chú thích và `scope` cho bảng, tiêu đề hộp thoại; công cụ `tools/contrast_check.py` đo tương phản trên giao diện thật ở cả hai chế độ (đạt).
- Hướng dẫn "Bắt đầu nhanh" khi chưa có dữ liệu; nhắc sao lưu sau 14 ngày; bảng phím tắt (nhấn ? hoặc ở Cài đặt): Alt+1–5, Ctrl+K, Ctrl+N, Ctrl+S, Ctrl+Z.
- Tổng quan: biểu đồ cột doanh số theo quý (2025, 2026, mục tiêu) và bảng chi tiết theo quý; hiển thị tốt ở chế độ tối.

## 0.7.0
- Sửa khách hàng là **trang con** của Danh sách khách hàng (không còn popup); có breadcrumb theo thuộc tính (Tổng quan › Danh sách khách hàng › Khu vực › Tên khách hàng) ở mọi trang; cảnh báo khi rời trang có thay đổi chưa lưu.
- Ô nhập số tiền hiển thị đầy đủ có dấu chấm ngăn cách (ví dụ 300.000.000), gợi ý "≈ 300 triệu", dòng tổng 2025/2026 cập nhật trực tiếp.
- Bảng doanh số kiểu Excel: đường kẻ mảnh, số căn phải thẳng với tiêu đề năm, đường kẻ đậm ngăn cách từng tháng; dòng khách hàng chọn được bằng bàn phím (Enter).
- Lịch làm việc từ thứ 2 đến thứ 7 (tự thêm Chủ nhật khi có việc); nút "Thống kê tháng" mở bảng thống kê theo loại, theo tuần, theo khách hàng.
- Giảm dung lượng bản cài bằng cách chỉ giữ ngôn ngữ vi và en-US của Electron.

## 0.6.1
- Bảng khách hàng: khối "tên + mã + trạng thái" xuống dòng gọn (tối đa 2 dòng), mọi dòng cao bằng nhau; các cột cố định gọn lại (626 px thay vì 730 px) và vùng số liệu trượt rộng hơn; trang Khách hàng dùng toàn bộ chiều ngang; nút "Mở rộng bảng" ẩn thanh bên (Esc để thoát).
- Việt hóa 100%: bỏ chữ Theme/Light/Dark/Design System; nút chọn tệp Excel bằng tiếng Việt; mọi thông báo lỗi và lỗi cập nhật hiển thị tiếng Việt; giao diện hệ thống của ứng dụng đặt tiếng Việt.
- Sửa lỗi: nút "Khởi động lại để cập nhật" hiện sai khi chưa có bản cập nhật.
- Quy trình phát hành tự tạo `latest.yml` để tính năng tự cập nhật hoạt động; `index.html` được dựng tự động trong quy trình build.

## 0.6.0
- Tổng quan: lời chào cá nhân (tên đặt ở Cài đặt) + câu động viên đổi hằng ngày, bộ lọc khu vực cho KPI và biểu đồ, biểu đồ đường doanh số theo tháng (2025 so với 2026) kèm 3 chỉ số phân tích, Top 5 khách hàng.
- Khách hàng: bảng trượt ngang cố định 6 cột đầu, thêm Q1–Q4 2026 và 12 tháng (2025/2026); trạng thái chuyển vào cột Khách hàng cạnh mã; nhập và sửa tay mã, quý, tháng; nút tính lại quý và tổng từ tháng; lưu trữ trong hộp thoại sửa; CSV có đủ quý/tháng.
- Bản cài Windows: mục "Cập nhật ứng dụng" trong Cài đặt (kiểm tra, tải, khởi động lại để cập nhật); dữ liệu được giữ nguyên.
- Sao lưu gồm cả tên hiển thị.

## 0.5.0
Giao diện theo bản vẽ Design System v0.2.1 với chức năng thật: nhập Excel, khách hàng, lịch làm việc, cài đặt, sao lưu.
