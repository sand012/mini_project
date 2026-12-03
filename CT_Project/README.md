# Booking a Group Study Room

## Problem

Apply computational thinking to design a workflow that meets the needs described in your chosen scenario.

### Scenario 1: Booking a Group Study Room

The library has one group study room. When a booking request arrives, staff check the booking log and its notes, then reply to the requester.

On 15 September, Group A has booked the room from **09:00 to 10:00** and needs another **10 minutes** to put away the projector. Group A has asked to move its booking to **10:30**, and the request is awaiting confirmation. Meanwhile, Group B wants to book the room from **10:00 to 10:30**.

Staff want to see which booking is in effect and when the room will be ready for the next group without having to compare the log with their messages each time.

## Phân công công việc cho 4 thành viên

| Thành viên | Sub-problem (làm trong code) | Thành phần trong `booking.py` | Phần viết báo cáo |
| --- | --- | --- | --- |
| 1 | 1. Receive request<br>2. Record status | `Booking`, các hằng số trạng thái, `request()`, `add_confirmed()` | Mục 1: Bảng thành viên<br>Mục 2: Problem Definition<br>Mục 5.1–5.2: Data model, trạng thái |
| 2 | 3. Compute occupied time<br>4. Check conflicts | `Booking.occupied`, `overlap()`, `_conflicts()` | Mục 3: Decomposition<br>Mục 4: Pattern Recognition, timeline |
| 3 | 5. Handle pending moves | `request_move()`, `_what_if_pool()`, `_evaluate()`, `decide_move()` | Mục 5.3: Quy tắc R1–R6<br>Mục 6: Flowchart thuật toán và user flow chart |
| 4 | 6. Reply and update board | `ready_time()`, `free_until()`, `next_free()`, `_offer()`, `board()` | Mục 7: Application<br>Mục 8: Conclusion<br>Phụ lục<br>Ghép file cuối |
