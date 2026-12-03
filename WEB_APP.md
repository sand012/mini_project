# StudyRoom — bàn làm việc nhân viên

Ứng dụng quản lý một phòng học nhóm, dành cho nhân viên thư viện. Toàn bộ giao diện và thông báo dùng tiếng Anh, giữ phong cách xanh của UI tham chiếu. Mã Python và báo cáo gốc được giữ nguyên.

## Run

Requires Node.js 20 or later.

```sh
npm install
npm run build
npm start
```

Open http://localhost:5173. `npm test` runs the JavaScript business-rule tests.

## Chức năng nhân viên

- Tạo lịch xác nhận trực tiếp; lịch bị trùng không được thêm vào sổ.
- Hủy lịch với lý do, giữ lịch sử thao tác; tìm kiếm theo nhóm hoặc mã sinh viên, lọc trạng thái.
- Nhận phòng trong khung giờ đã đặt. Khi đã nhận phòng, yêu cầu đổi lịch cũ hết hiệu lực.
- Trả phòng ghi lại giờ thực tế. Có thời gian dọn thì chuyển sang Đang dọn; nhân viên xác nhận dọn xong sau thời gian tối thiểu. Phòng không tự giải phóng khi nhóm chưa trả hoặc chưa dọn xong.
- Chỉ có một phòng, không có chức năng sửa giờ hoặc chuyển phòng.
- Mở thứ Hai–thứ Bảy, 07:00–17:00, tính cả thời gian dọn; mặc định dọn 0 phút, không bắt buộc giãn cách.
- Bản sao lưu JSON phiên bản 1 vẫn đọc được. Các bản ghi phòng khác từ phiên bản trước được giữ trong dữ liệu sao lưu nhưng không xuất hiện trong giao diện một phòng.
- Dữ liệu lưu trong trình duyệt; chưa có cơ sở dữ liệu dùng chung hoặc đăng nhập nhân viên.
- CSS được build cục bộ; phông Manrope là tài nguyên trực tuyến tùy chọn.

## Tình huống ngày 15/9

Khởi tạo tình huống một lần trong lịch 15/09/2026: Group A 09:00–10:00, dọn 10 phút, đang xin dời 10:30–11:30; Group B xin 10:00–10:30 và bị trùng thời gian dọn của A. Không xóa các bản ghi cũ hoặc ghi đè quyết định đã lưu. Nếu có lịch xác nhận khác đè lên lịch gốc A, không tự chèn lịch mẫu gây trùng phòng.

Ứng dụng mở tình huống tại mốc 09:30 ngày 15/9. Dữ liệu tình huống nằm trong `studyroom.scenario.staff.v1`, tách khỏi lịch quản lý hàng ngày trong `studyroom.schedules.v1`, tránh ghi đè lịch người dùng đã nhập. Nút View 15 September mở lại tình huống và giữ các quyết định đã lưu; Use current time trở về lịch quản lý hàng ngày và đồng hồ thật UTC+7. Management date và Processing time là mốc dùng khi ghi nhận thao tác. Không có menu Case Preset hoặc Rule Inspector.

Trước quyết định, phòng sẵn sàng 10:10. Duyệt yêu cầu dời A: lịch cũ thành REPLACED, lịch mới CONFIRMED, yêu cầu B tự được xác nhận và phòng sẵn sàng ngay từ 09:30. Từ chối: lịch A ban đầu vẫn hiệu lực và B vẫn CONFLICT.

## Source reference

Business rules: https://github.com/sand012/mini_project/blob/main/CT_Project/booking.py at commit eabc9ca6bfd80450804128800f822ab1b08ec205.

The incomplete `CT_Project/src/booking.py` uses a different preliminary status model. The original rules remain in `src/booking.js`; staff operations and actual room lifecycle are in `src/staff.js`. Automated tests cover both the repository scenario and the new staff workflows. The explanatory framework tabs have been removed.
