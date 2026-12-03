# Mini Project — Booking a Group Study Room

Áp dụng tư duy tính toán để thiết kế quy trình đặt phòng học nhóm cho thư viện.

Đề bài đầy đủ và bảng phân công 4 thành viên: [CT_Project/README.md](CT_Project/README.md).

## Cây thư mục

```text
mini_project/
├── .gitignore
├── README.md
└── CT_Project/
    ├── README.md                         # Đề bài và phân công công việc
    ├── src/
    │   ├── __init__.py
    │   ├── booking.py                    # Mô hình dữ liệu và xử lý đặt phòng
    │   └── main.py                       # Điểm chạy chương trình, minh họa tình huống
    ├── data/
    │   └── .gitkeep                      # Chỗ lưu dữ liệu đặt phòng mẫu
    ├── tests/
    │   └── .gitkeep                      # Chỗ viết kiểm thử nghiệp vụ
    └── report/
        ├── final_report.md               # Khung báo cáo tổng hợp
        ├── sections/
        │   ├── member1_problem_abstraction.md
        │   ├── member2_decomposition_patterns.md
        │   ├── member3_rules_flowcharts.md
        │   └── member4_application_conclusion.md
        ├── flowcharts/
        │   └── .gitkeep                  # Sơ đồ thuật toán và luồng người dùng
        └── figures/
            └── .gitkeep                  # Timeline, ảnh minh họa và kết quả chạy
```

## Vị trí làm việc

| Thành viên | Phần mã nguồn trong `CT_Project/src/booking.py` | Phần báo cáo |
| --- | --- | --- |
| 1 | `Booking`, trạng thái, `request()`, `add_confirmed()` | [Problem & Abstraction](CT_Project/report/sections/member1_problem_abstraction.md) |
| 2 | `Booking.occupied`, `overlap()`, `_conflicts()` | [Decomposition & Patterns](CT_Project/report/sections/member2_decomposition_patterns.md) |
| 3 | `request_move()`, `_what_if_pool()`, `_evaluate()`, `decide_move()` | [Rules & Flowcharts](CT_Project/report/sections/member3_rules_flowcharts.md) |
| 4 | `ready_time()`, `free_until()`, `next_free()`, `_offer()`, `board()` | [Application & Conclusion](CT_Project/report/sections/member4_application_conclusion.md) |

## Cách sử dụng cấu trúc

- Viết logic nghiệp vụ trong `CT_Project/src/booking.py`, phần chạy minh họa trong `CT_Project/src/main.py`.
- Lưu dữ liệu mẫu trong `CT_Project/data/` và các bài kiểm thử trong `CT_Project/tests/`.
- Mỗi thành viên viết vào file tương ứng trong `report/sections/`.
- Lưu sơ đồ trong `report/flowcharts/`, hình minh họa trong `report/figures/`.
- Thành viên 4 tổng hợp nội dung vào `report/final_report.md`.

Hiện repo mới có khung thư mục và file, chưa triển khai chương trình đặt phòng.
