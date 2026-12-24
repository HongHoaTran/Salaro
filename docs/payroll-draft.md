# Salaro: dự thảo dự án (chưa build)

Trả lương đa tiền tệ: doanh nghiệp trả lương bằng USDC hoặc EURC cho nhiều người cùng lúc, trên Arc.

## 1. Gợi ý tên

| Tên | Ý nghĩa | Ghi chú |
|---|---|---|
| **Salaro** (đề xuất) | Salary + "ro" ngắn gọn | Dễ đọc, dễ nhớ, nghe như thương hiệu fintech |
| **PayRun** | "Pay run" là thuật ngữ chạy kỳ lương | Rõ nghĩa với kế toán/HR |
| **Luong3** | Lương + 3 (ba bước: nạp, đổi, trả) | Gần gũi người Việt |
| **BatchPay** | Trả hàng loạt | Mô tả chức năng, ít cá tính |
| **PayrollArc** | Payroll trên Arc | Rõ chain, nhưng gắn chặt tên chain |

## 2. Một câu mô tả

Doanh nghiệp nạp một loại stablecoin, chọn loại tiền lương cho từng nhân viên (USDC hoặc EURC), và trả cả bảng lương bằng một lần bấm.

## 3. Đối tượng và vấn đề

- **Người dùng chính:** doanh nghiệp nhỏ và vừa, đội remote, studio, DAO có nhân sự ở nhiều nước.
- **Người nhận:** nhân viên, freelancer muốn nhận USD hoặc EUR.
- **Vấn đề:** chuyển khoản quốc tế chậm, phí cao, đổi ngoại tệ mờ đục, trả từng người thủ công.
- **Giá trị cốt lõi:** một bảng lương, một lần ký, mọi người nhận đúng loại tiền và đúng số tiền, có biên lai onchain.

## 4. Luồng chính

1. **Kết nối ví** của công ty (người trả lương).
2. **Tạo bảng lương:** thêm người nhận (địa chỉ ví, tên, số tiền, loại tiền USDC hoặc EURC). Nhập tay hoặc nhập CSV.
3. **Xem trước:** tổng cần chi theo từng loại tiền, tổng phí gas, cảnh báo địa chỉ trùng hoặc sai.
4. **Đổi tiền (nếu thiếu):** công ty giữ USDC nhưng bảng lương cần EURC thì đổi phần thiếu trước khi trả. Có báo giá và độ trượt giá rõ ràng.
5. **Trả lương:** một lần bấm, hệ thống xử lý theo lô. Mỗi người nhận một giao dịch hoặc một lô giao dịch.
6. **Biên lai và lịch sử:** từng kỳ lương có trạng thái từng người (thành công, lỗi, chờ), link explorer, xuất CSV.
7. **Trang cho người nhận (phase 2):** nhân viên xem lịch sử lương của mình bằng ví.

## 5. Phạm vi bản đầu (MVP)

**Làm:**
- Trả lương hàng loạt bằng USDC và EURC từ ví kết nối trên Arc Testnet.
- Nhập CSV, kiểm tra hợp lệ, xem trước.
- Đổi USDC sang EURC (và ngược lại) trước khi trả, với báo giá hiển thị.
- Lịch sử kỳ lương lưu cục bộ kèm link explorer.

**Để sau:**
- Lên lịch lương định kỳ tự động.
- Phê duyệt nhiều người (multisig, kế toán + giám đốc).
- Trang riêng cho nhân viên, bảng lương theo nhóm, báo cáo thuế.
- Cầu nối từ chain khác về Arc, onramp từ tiền pháp định.
- Mainnet.

## 6. Kiến trúc đề xuất

**Frontend:** Vite + React + TypeScript, wagmi + ConnectKit (đã có sẵn trong dự án).

**Hai hướng cho phần trả hàng loạt:**

| | A. Gửi nhiều giao dịch từ ví | B. Contract trả hàng loạt |
|---|---|---|
| Cách làm | Ví ký lần lượt từng chuyển khoản ERC-20 | Một contract nhận danh sách người nhận + số tiền, trả trong một giao dịch |
| Ưu | Không cần contract, đơn giản, không giữ tiền hộ | Một chữ ký, một biên lai, đồng bộ trạng thái |
| Nhược | Nhiều lần ký, một giao dịch lỗi giữa chừng | Cần viết, kiểm thử, kiểm toán contract; cần approve trước |

**Đề xuất:** làm B cho bản đầu, vì "trả cho nhiều người cùng lúc" là giá trị cốt lõi. Contract `PayrollDisperser` đơn giản:
- Hàm trả hàng loạt theo một loại token: nhận mảng người nhận và số tiền, kéo token từ người gọi bằng `transferFrom`, chuyển cho từng người.
- Không giữ số dư, không có quyền admin, không nâng cấp. Người gọi phải approve trước.
- Giới hạn độ dài lô để không vượt gas; có sự kiện cho mỗi khoản trả.
- Trả hai loại tiền thì gọi hai lần (một lần USDC, một lần EURC).

**Đổi tiền:** dùng bộ công cụ đổi token của Circle (App Kit hoặc Swap Kit), có sẵn trong dự án. Phải kiểm tra tuyến USDC/EURC có chạy trên Arc Testnet không (xem mục 8).

**Lưu trữ:** lịch sử kỳ lương lưu ở trình duyệt (localStorage) trong bản đầu; đọc sự kiện từ contract để đối chiếu. Không cần backend ở MVP.

## 7. Các màn hình

1. **Tổng quan:** số dư USDC và EURC của ví, nút "Tạo bảng lương", kỳ lương gần đây.
2. **Soạn bảng lương:** bảng người nhận, chọn loại tiền, nhập CSV, kiểm tra lỗi từng dòng.
3. **Xem trước và đổi tiền:** tổng theo từng loại tiền, thiếu bao nhiêu, báo giá đổi, phí gas.
4. **Xác nhận và theo dõi:** các bước (đổi, approve, trả), trạng thái thời gian thực.
5. **Lịch sử và biên lai:** danh sách kỳ lương, chi tiết từng người, xuất CSV.

## 8. Cần kiểm tra trước khi build

| Điều chưa chắc | Cách kiểm |
|---|---|
| Tuyến đổi USDC/EURC có hoạt động trên Arc Testnet không, giới hạn và phí | Gọi thử báo giá bằng bộ công cụ đổi token; không có thì bản đầu chỉ trả bằng loại tiền công ty đang giữ |
| Số người tối đa một lô (giới hạn gas) | Deploy contract thử trên testnet, đo với 25, 50, 100 người |
| EURC testnet lấy ở đâu để thử | Dùng faucet testnet của Arc Studio; kiểm tra có drip EURC cho Arc không |
| Phí gas thực tế của một lô (gas tính bằng USDC) | Đo trên testnet, không ước tính |
| Địa chỉ nhận là hợp đồng hoặc bị chặn token (blocklist của stablecoin) | Một khoản lỗi không được làm hỏng cả lô: quyết định rõ trả lô theo kiểu "tất cả hoặc không" hay "bỏ qua khoản lỗi" |

## 9. Rủi ro và quyết định cần bạn chốt

1. **Một khoản lỗi thì sao?** Đề xuất: "tất cả hoặc không" cho MVP (an toàn, dễ hiểu), kèm bước kiểm tra trước để giảm lỗi.
2. **Ai có quyền trả lương?** MVP: một ví duy nhất. Multisig để sau.
3. **Sai địa chỉ là mất tiền.** Cần xem trước rõ ràng, cảnh báo địa chỉ trùng, và bước xác nhận cuối.
4. **Số tiền theo đơn vị nào?** Hiển thị và nhập bằng USDC/EURC 6 decimals; không dùng số liệu gas native trong bảng lương.
5. **Tuân thủ:** trả lương thật liên quan thuế, luật lao động và KYC. Bản này là công cụ chuyển tiền onchain, không thay thế kế toán hay tuân thủ. Cần ghi rõ trong app.
6. **Contract chạm tiền thật:** nên kiểm tra bảo mật trước khi dùng cho tiền thật; bản đầu chỉ chạy testnet.

## 10. Kế hoạch build

| Giai đoạn | Việc | Kết quả |
|---|---|---|
| 1 | Viết và kiểm thử contract trả hàng loạt, deploy testnet, đo gas và độ dài lô | Contract chạy, có số đo thật |
| 2 | Soạn bảng lương: nhập tay, CSV, kiểm tra hợp lệ | Màn 2 hoạt động |
| 3 | Approve và trả hàng loạt, theo dõi trạng thái, biên lai | Trả lương end-to-end bằng USDC |
| 4 | Thêm EURC và đổi tiền (nếu tuyến khả dụng) | Bảng lương đa tiền tệ |
| 5 | Lịch sử, xuất CSV, hoàn thiện giao diện và trạng thái lỗi | Bản dùng thử hoàn chỉnh |
| 6 | Kiểm tra bảo mật contract, rà soát toàn bộ, deploy | Link dùng thử |

## 11. Thước đo thành công của bản đầu

- Trả lương cho 50 người bằng hai loại tiền trong một lần thao tác.
- Mỗi kỳ lương có biên lai đối chiếu được trên explorer.
- Thiếu loại tiền thì người dùng hiểu ngay và đổi được mà không rời app.
