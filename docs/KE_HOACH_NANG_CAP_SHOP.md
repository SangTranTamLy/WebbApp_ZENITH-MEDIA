# ZENITH MEDIA · Kế hoạch nâng cấp shop

**Trạng thái bàn giao ngày 26/11/2026.** Bản demo đã có giao diện ống kính 3D, luồng mua riêng, bộ lọc theo phiên bản, xem nhanh, ảnh tải theo kích thước, truy vấn danh mục, màn hình quản trị và thông tin chia sẻ theo sản phẩm. Các bảng bên dưới ghi mốc trước khi sửa và tiêu chí ban đầu. Phần A3 vẫn cần hàng bán và tài khoản dịch vụ thật để nghiệm thu. [Kết quả thực đo và phạm vi đã kiểm tra](SHOP_AUDIT.md) · [Demo trên máy tính và điện thoại](../output/zenith-motion/index.html)

**Ngày rà soát 26/11/2026.** Đối tượng sử dụng là Sang, người quản trị shop, và lập trình viên triển khai. Kế hoạch dựa trên bản đang chạy trong workspace, gồm cả các thay đổi giao diện sau commit `a36e882`.

**Ưu tiên đầu tiên là trải nghiệm chọn và mua một asset trên điện thoại.** Khách cần nhìn thấy tác phẩm, biết bản nào dùng được, thấy đúng giá và mua riêng một món mà vẫn giữ được những món đang cân nhắc. Song song với việc sửa luồng này, Sang có thể chuẩn bị một bộ sản phẩm thật để nghiệm thu từ email xác minh đến file tải cuối cùng.

## 1. Những gì đã kiểm chứng

Đã rà 124 tệp mã nguồn, cấu hình, migration, script, test và tài liệu của shop. Phần media gồm manifest và 43 tệp hình, video, ZIP trong `demo-assets`. Đã đối chiếu đặc tả mục 0–24 với web, API, worker xử lý media, gói kiểu dữ liệu dùng chung, CI, dữ liệu demo và tài liệu vận hành. Thư mục dependency, bản build, báo cáo chạy thử và bản sao công việc cũ được phân biệt với mã ứng dụng. [Đặc tả gốc](Plan_Shop.md) · [Kiến trúc](ARCHITECTURE.md) · [Lịch sử nghiệm thu](SHOP_AUDIT.md)

| Phạm vi | Kết quả quan sát | Ý nghĩa đối với kế hoạch |
| --- | --- | --- |
| Kiểm thử lại | `pnpm check` đạt typecheck, build, lint, 48 test API và 2 test worker. Playwright Chromium đạt 9/9. Cloudflare Workers đạt typecheck và bundle dry-run. | Dùng bộ này để bảo vệ các hành vi hiện hành khi sửa giỏ, truy vấn và quyền tải. |
| Giao diện | Đã xem ảnh desktop/mobile, sáng/tối. Báo cáo trước đó kiểm tra 15 tổ hợp trang và kích thước. Khi đo lại Aurora bằng Chromium ở 390 × 844, preview bắt đầu tại 150 px, giá tại 942 px, cụm nút mua tại 1.021 px. Ở desktop 1.440 px, giá ở 457 px và nút ở 538 px. | Bố cục desktop có thể làm mẫu. Trên điện thoại, bảng thông số và phần mô tả đang đẩy quyết định mua xuống quá xa. |
| Giỏ khách | Trong một phiên khách mới, thêm Aurora vào giỏ rồi bấm “Mua ngay” ở Blue Hour. Khi đến màn hình đăng nhập, giỏ chỉ còn Blue Hour. | Sửa cả luồng chọn ở web và thao tác xóa giỏ khi API tạo đơn. |
| API công khai | Demo có 6 sản phẩm. Đo lại JSON chưa nén được 3.739 byte cho danh mục dạng thẻ, 3.960 byte cho trang chủ và 12.355 byte cho chi tiết Aurora kèm sản phẩm liên quan. | Hợp đồng dạng thẻ đã cải thiện lượng dữ liệu truyền. Chi phí đọc database cần được đo riêng với kho lớn. |
| Quy mô catalog | Thử API Express với PGlite trong bộ nhớ, giữ nguyên 6 thẻ trả về. Khi tăng từ 6 lên 1.000 sản phẩm, trung vị thời gian lấy cùng trang tăng từ 5,5 ms lên 75,3 ms. JSON chỉ tăng từ 3.739 lên 3.742 byte do trường tổng số. | Chi phí xử lý phía máy chủ đã tăng theo quy mô ngay cả khi người xem nhận cùng nội dung. Đây là phép đo local, một luồng đọc. |
| Hiệu năng trang chủ | Hồ sơ đo local đã lưu ghi LCP trung vị 2,496 giây sau nâng cấp, trước đó là 2,680 giây. Mỗi bản được đo 3 lượt tải mới ở 390 × 844, DPR 2, CPU chậm 4×, mạng 200 kB/s và độ trễ 90 ms. | Dùng cùng cấu hình để so sánh các thay đổi. Số liệu khách thật sẽ phải thu sau khi có lưu lượng. |
| Chia sẻ sản phẩm | Khi mở trực tiếp `/shop` và `/products/aurora`, cả hai cùng tiêu đề trình duyệt và đều thiếu canonical, `og:title`. | Mỗi đường dẫn sản phẩm cần có tiêu đề và ảnh đại diện riêng khi được gửi cho khách. |
| Môi trường thật | Health của bản kiểm tra trả `mode=demo`. Seed dùng file `demo-preset.txt` để minh họa giao một preset AE. Hồ sơ vận hành ghi nhận còn chờ Supabase mới và nghiệm thu các dịch vụ thật. | Điều kiện mở bán nằm ở hàng bán được, thanh toán, email, giao file và khôi phục. Chưa có số liệu doanh thu, chuyển đổi, tải hệ thống hoặc chi phí production. |

## 2. Ba đợt triển khai

Ước lượng dưới đây tính bằng **ngày công của một lập trình viên full-stack** quen dự án, gồm viết mã, review và kiểm thử. Sang phụ trách nội dung, quyền sử dụng, tài khoản dịch vụ và đối soát. Ngày chờ file, email, quyền truy cập hoặc quyết định mở bán tính riêng. Các mục tiêu số là đề xuất để nghiệm thu.

| Đợt | Hạng mục theo thứ tự | Ngày công | Kết quả có thể nghiệm thu |
| --- | --- | ---: | --- |
| A · Luồng mua và bán thử | A0 đo mốc 0,5–1 · A1 giỏ và báo giá 3–5 · A2 trang sản phẩm mobile 2–3 · A3 nghiệm thu dịch vụ và hàng thật 3–5 | 8,5–14 | Một người có thể chọn đúng bản, mua riêng, tìm lại đơn và mở được file đã mua. Có biên bản diễn tập trên môi trường được cấp. |
| B · Trưng bày và tìm sản phẩm | B1 media thật 3–5 · B2 truy vấn catalog 4–7 · B3 bộ lọc 3–5 · B4 xem nhanh và so sánh 3–5 | 13–22 | Khách xem được hiệu quả của tài nguyên, lọc đúng lựa chọn và so sánh sản phẩm ngay tại danh mục. Có kết quả đo trên kho 1.000 và 10.000 sản phẩm giả lập. |
| C · Hậu mãi và vận hành | C1 thư viện và hỗ trợ 2–3 · C2 quản trị, worker và gửi thông báo 3–5 · C3 trang chia sẻ và đo chuyển đổi 3–5 | 8–13 | Sang nhìn thấy đơn hoặc job đang chờ. Khách tìm lại bản đã mua. Link sản phẩm chia sẻ đúng hình, và số đơn đã thanh toán đối chiếu được với hệ thống. |

**Tổng dự kiến khoảng 30–49 ngày công**, tương đương 6–10 tuần nếu làm toàn thời gian. Có thể nghiệm thu bản bán thử sau đợt A khi các điều kiện thực tế bên dưới đã đạt. B2 có thể bắt đầu bằng dữ liệu giả trong lúc chờ hàng thật. B3 phụ thuộc hợp đồng truy vấn của B2. Phần so sánh của B4 phụ thuộc media của B1. Các sự kiện đo lường cần chốt tên từ A0 để có mốc so sánh.

## 3. Đợt A · Chọn đúng, trả đúng, nhận đúng

### A0 · Ghi lại mốc trước khi sửa

- Lưu cùng một bộ ảnh và kết quả đo cho trang chủ, danh mục, Aurora, một AE Asset, một Bundle, giỏ và màn hình QR. Dùng 390 × 844 và 1.440 px làm cặp so sánh chính, thêm 320 px để bắt lỗi xuống dòng. Chạy bản build phục vụ cục bộ khi đo tốc độ.
- Dùng ba tình huống xuyên suốt để review mỗi thay đổi. Một khách mới mua video 720p. Một người dùng AE kiểm tra plugin và phiên bản phần mềm. Một khách cũ mua Bundle có video mình đã sở hữu.
- Ghi phiên bản mã, seed, request/byte, LCP, vị trí giá/nút mua, kết quả quote và trạng thái thư viện. Bổ sung ca hồi quy dành cho luồng “Mua ngay” đã quan sát. [Bộ test trình duyệt](../tests/e2e/store.spec.ts) · [Test luồng khám phá](../tests/e2e/discovery.spec.ts)

### A1 · Tách “Mua ngay” khỏi giỏ và xác nhận giá trước khi lập đơn

- Cho lần mua riêng mang danh sách lựa chọn độc lập qua đăng nhập, quay lại và tải lại trang. Ví dụ giỏ có Aurora, khách mua ngay Blue Hour, checkout hiển thị riêng Blue Hour. Hủy lần mua hoặc hoàn tất đơn vẫn còn Aurora. Với checkout từ giỏ, chỉ bỏ các lựa chọn đã đặt thành công. Thực hiện quy tắc đó cả trong transaction tạo đơn và trạng thái trên trình duyệt.
- Giỏ khách và giỏ tài khoản hiện ghép qua một khóa local. Chuẩn hóa việc ghép một lần theo danh tính, lưu đúng giỏ khi đổi tài khoản, tuần tự hóa hoặc đánh phiên bản các cập nhật. Khi lưu thất bại, hiển thị trạng thái và cho đồng bộ lại. Kiểm tra hai tab, thao tác thêm/bỏ nhanh và món vừa ngừng bán.
- API hiện tính lại giá khi tạo đơn. Request xác nhận gồm lựa chọn, coupon, phiên bản điều khoản và khóa chống tạo đơn trùng. Bổ sung mã phiên bản cho báo giá mà khách đã xem. Nếu số tiền hoặc khoản giảm thay đổi, cho xem chênh lệch bằng VND và xác nhận lại trước khi hiện QR. Khách xem giá quy đổi USD vẫn thấy rõ số VND phải chuyển. Với retry của đơn đã ghi thành công, trả lại đúng đơn cũ.
- **Nghiệm thu** bằng giỏ Aurora + mua riêng Blue Hour trước/sau đăng nhập, quay lại từ checkout, refresh ngay sau tạo đơn, hai tab, và coupon hết hiệu lực giữa hai bước. Một yêu cầu gửi lại chỉ tạo một đơn. Đơn 0 đồng tiếp tục đi theo quy tắc server đang có. Với đơn có tiền, “Tôi đã chuyển khoản” chỉ chuyển sang trạng thái chờ đối soát. [Đồng bộ giỏ](../apps/web/src/lib/Provider.tsx) · [Checkout](../apps/web/src/pages/Checkout.tsx) · [Xử lý đơn](../apps/api/src/services/commerce.ts) · [Tính giá](../apps/api/src/domain/pricing.ts)

### A2 · Đưa quyết định mua lên gần tác phẩm

- **Điện thoại.** Đặt tên, loại sản phẩm và giá cạnh preview đầu trang. Sau preview là lựa chọn đang bán và hành động chính. Chuyển mô tả dài, thông số phụ và danh sách file xuống dưới. Dùng thanh mua khi cuộn hiện có, đồng bộ nó với lựa chọn đang xem, trạng thái đã sở hữu và vùng an toàn ở đáy màn hình.
- **Desktop.** Giữ preview lớn cạnh bảng mua. Video hiển thị độ phân giải, FPS và thời lượng. AE ưu tiên phiên bản phần mềm, plugin/font bắt buộc và file kèm. Bundle liệt kê món đã sở hữu, khoản được trừ và số còn phải trả theo báo giá của server. Hiện một hành động chính phù hợp, như “Mua ngay” hoặc “Mở Thư viện”.
- **Nhận diện.** Dùng nền sáng và tím hiện có cho nút chính, lựa chọn đang bật và focus. Lấy khung hình thật từ sản phẩm làm ảnh bìa. Căn lề tiêu đề, giá và nút nhất quán giữa thẻ, bảng mua và checkout. Kiểm tra chữ Việt có dấu, tên bản phát hành dài, đơn vị giá và độ tương phản trên nền tối.
- Dòng tóm tắt giấy phép cạnh nút mua hiện viết trực tiếp trong component, còn tab giấy phép đọc cấu hình. Lấy cả hai từ nội dung đã được chủ shop duyệt và cùng phiên bản điều khoản. Với asset thiếu thông số, hiển thị các trường đã xác minh.
- **Nghiệm thu** ở Aurora, 390 × 844, giá và một hành động chọn/mua xuất hiện ngay màn hình đầu với cỡ chữ thông thường. Ở 320 px và khi tăng cỡ chữ, mọi nút vẫn tới được bằng cuộn hoặc bàn phím. Đổi 540p/720p cập nhật cùng lúc giá, file và trạng thái sở hữu. So ảnh trên VI/EN, sáng/tối và thử với bàn phím. [Trang sản phẩm](../apps/web/src/pages/Product.tsx) · [Thẻ sản phẩm](../apps/web/src/components/ProductCard.tsx) · [Trình phát preview](../apps/web/src/components/Preview.tsx)

### A3 · Diễn tập một lượt bán bằng hàng thật

| Người phụ trách | Việc cần chuẩn bị | Bằng chứng nghiệm thu |
| --- | --- | --- |
| Sang · nội dung | Chọn hàng đại diện cho các loại định bán. Bộ mẫu đề xuất gồm video hai độ phân giải, một preset/project AE và một Bundle có phần giao nhau với video lẻ. Chuẩn bị bản gốc, bìa, clip minh họa, README VI/EN, giá, quyền sử dụng, điều kiện hoàn tiền và thông số đã thử. | Mở được video đúng chất lượng, áp được preset trong phiên bản AE công bố, giải nén và đối chiếu đủ thành phần Bundle. |
| Lập trình viên + Sang · tài khoản | Đối chiếu đúng Supabase project mới. Kiểm kê trước migration. Chạy vòng đăng ký, xác minh, khôi phục và OTP bằng hộp thư thử được cấp. Phân biệt email xác thực với email xác nhận thanh toán. | Email đến đúng nơi, callback quay về đúng trang mua, khách đã xác minh tiếp tục được đơn. Điều kiện mở checkout và thông tin hỗ trợ do Sang duyệt. |
| Sang · đối soát | Kiểm tra tên người nhận, nội dung chuyển khoản, tiền VND, thời hạn QR 15 phút và đường hỗ trợ khi báo muộn. Nếu có giao dịch kiểm soát trên dịch vụ thật, Sang chọn và cho phép riêng. | Ghi cùng một mã đơn ở các bước tạo, báo chuyển, xác nhận và mở thư viện. Bấm xác nhận lặp vẫn có một khoản thanh toán. Trường hợp lệch tiền đi qua xử lý ngoại lệ có ghi nhận. |
| Lập trình viên · giao file | Dùng R2 thử nghiệm với file nhỏ và file lớn đại diện cho hàng bán. Kiểm tra upload, CORS, URL tải có hạn, Range, cấp link mới và phục hồi đúng checksum. Phục hồi thử bản sao DB cùng file sang nơi cách ly. | Mở được bản đã mua sau một lần ra release mới, sau khi sản phẩm ngừng bán và sau khi phục hồi. Ghi thời gian phục hồi và mốc dữ liệu khôi phục được. |

Nếu chưa có tài khoản dịch vụ hoặc media thật, A1, A2 và benchmark B2 vẫn triển khai được cục bộ. Trạng thái bán thử khi ấy là **chờ nghiệm thu tích hợp**. [Runbook đang dùng](OPERATIONS.md) · [Nguồn và giới hạn media demo](DEMO_ASSETS.md)

## 4. Đợt B · Làm shop đẹp bằng chính sản phẩm

### B1 · Ảnh và preview cho hàng vừa đăng

`Artwork` hiện suy ra bộ WebP 160/480/800 px từ tên sáu ảnh demo. Ảnh mới dùng URL gốc. Bổ sung metadata cho ảnh dẫn xuất gồm kích thước, tỷ lệ, poster và URL công khai. Dùng tác vụ media để tạo những kích thước thực sự cần, lưu theo revision và có ảnh gốc dự phòng cho sản phẩm cũ. Tách bản dùng để trưng bày khỏi file đã bán.

Trong trình sửa sản phẩm, bổ sung chọn khung poster và vùng giữ chủ thể khi cắt. Tác phẩm được đưa lên trang chủ qua lựa chọn Hero của Admin đang có. Cùng một bìa phải đọc được ở thẻ nhỏ hai cột, hình hero rộng và chế độ tối. Hero phát theo thao tác. Preview thẻ tiếp tục phát tắt tiếng khi đủ phần ảnh trong màn hình, dừng khi rời vùng nhìn. Với tiết kiệm dữ liệu hoặc giảm chuyển động, chỉ nạp video khi khách yêu cầu.

**Nghiệm thu** bằng một upload có tên bất kỳ ngoài bộ demo. Mobile nhận đúng ảnh nhỏ, desktop đủ nét, ảnh lỗi vẫn có dự phòng. Mở danh mục ở chế độ tiết kiệm dữ liệu không tự tải MP4. Kiểm tra số byte của hình lớn nhất và tình trạng giật bố cục sau khi ảnh về. [Artwork](../apps/web/src/components/Artwork.tsx) · [Showcase](../apps/web/src/components/StudioShowcase.tsx) · [Worker media](../apps/worker/src/main.ts) · [Trình chỉnh sản phẩm](../apps/web/src/admin/ProductEditor.tsx)

### B2 · Đưa truy vấn danh mục xuống PostgreSQL

- `view=cards` đã bỏ lượt đọc bảng file. Hiện API vẫn đọc toàn bộ products, offers và categories, dựng danh sách rồi mới lọc, sắp xếp và cắt trang. Chi tiết theo slug dựng lại catalog đầy đủ. Giỏ và wishlist cũng dùng `/cart/details` để lấy toàn bộ sản phẩm trước khi chọn món cần. Báo giá đọc toàn bộ orders/coupons trong đường tính hiện tại.
- Tạo truy vấn riêng theo mục đích. Danh mục chỉ lấy trường dùng để vẽ thẻ và số kết quả. Chi tiết lấy theo slug, phần liên quan trả tối đa bốn thẻ tóm tắt. Trang chủ lấy các nhóm Admin chọn. Giỏ tra theo offer ID đang có, wishlist theo product ID của tài khoản. Khi tối ưu quote, giữ phép tính giá tập trung và chỉ lấy dữ kiện cần cho những lựa chọn, coupon và quyền sở hữu liên quan.
- Giữ tìm kiếm nhiều từ VI/EN không dấu, danh mục cha/con, thứ tự ưu tiên của Admin, cách đếm, thứ tự phụ theo ID, nút “Xem thêm” và đường dẫn cũ. Lọc trên bản đã công bố. Sản phẩm ngừng bán tuân theo quy tắc riêng của trang chi tiết và thư viện.
- Dựng dữ liệu cách ly 1.000 và 10.000 sản phẩm với nhiều lựa chọn, giá trùng, danh mục ẩn và quyền đã mua. Ghi kế hoạch `EXPLAIN (ANALYZE, BUFFERS)` cho các truy vấn đọc thông dụng. Chọn chỉ mục sau khi xem hàng đọc, số buffer, thời gian và tần suất. Chỉ xét thu hẹp khóa giao dịch dùng chung khi đã đo thời gian chờ dưới tải. Giữ ràng buộc duy nhất cho đơn, tham chiếu ngân hàng và quyền mua.
- Hai bộ chạy migration hiện đi theo danh sách SQL và dấu hiệu tồn tại của bảng/cột khác nhau. Trước khi thêm chỉ mục hoặc cột mới, thống nhất thứ tự migration, chạy cả database sạch lẫn bản nâng cấp chứa đơn cũ. Nếu dùng cache, bắt đầu ở dữ liệu công khai có cơ chế làm mới sau publish, đổi giá hoặc ẩn danh mục. Quote, đơn, thư viện và link tải tiếp tục là dữ liệu riêng theo người dùng.

Phép đo ban đầu dùng API Express qua loopback và PGlite trong bộ nhớ. Gọi `/api/catalog?view=cards&limit=6&sort=featured`, khởi động nóng hai lượt cho mỗi cỡ kho, lấy trung vị bảy lượt tuần tự. Thêm 994 sản phẩm mô phỏng từ Blue Hour, mỗi sản phẩm có một lựa chọn, slug riêng và ưu tiên thấp hơn để trang đầu giữ nguyên sáu ID. Kết quả 5,5 ms và 75,3 ms ở bảng đầu là thời gian nhận trọn JSON. Bước tiếp theo cần đo PostgreSQL staging với cả sản phẩm nhiều lựa chọn, Bundle và lưu lượng đồng thời.

**Nghiệm thu** bằng cách đối chiếu nội dung và thứ tự kết quả cũ/mới trên bộ demo, rồi đo ở kho lớn. Đề xuất mục tiêu ban đầu p95 API danh mục ≤ 300 ms và chi tiết ≤ 400 ms với 20 phiên đọc đồng thời, cache ứng dụng tắt, database đã làm nóng, chạy 5 phút ở môi trường thử ghi rõ cấu hình. Công bố kết quả đo thực và số truy vấn, điều chỉnh mục tiêu theo hạ tầng được chọn. [API danh mục](../apps/api/src/app.ts) · [Dịch vụ catalog](../apps/api/src/services/catalog.ts) · [Repository](../apps/api/src/db/repository.ts) · [Migration PostgreSQL](../apps/api/src/db/migrate.ts) · [Khởi tạo PGlite](../apps/api/src/db/local.ts) · [Tài liệu EXPLAIN của PostgreSQL](https://www.postgresql.org/docs/current/using-explain.html)

### B3 · Bộ lọc trả đúng lựa chọn có thể mua

Trên trang Khám phá, bổ sung chất lượng và khoảng giá trước. Với AE, bổ sung phiên bản tương thích khi dữ liệu đã được chuẩn hóa. Desktop dùng khu vực lọc bên danh mục hiện có. Mobile mở bảng lọc, thấy số kết quả và có nút áp dụng. Các bộ lọc đang bật có thể bỏ riêng lẻ, hiện trong URL, giữ được khi Back hoặc gửi link. Khi thiếu kết quả, cho bỏ riêng điều kiện vừa áp và giữ từ khóa khách đã gõ.

**Ca nghiệm thu đặc trưng của shop.** Aurora có 540p giá 120.000 ₫ và 720p giá 180.000 ₫. Lọc 720p và tối đa 150.000 ₫ phải loại Aurora. Nâng ngưỡng lên 180.000 ₫ phải thấy lại sản phẩm và giá của đúng lựa chọn 720p. Cả hai điều kiện phải khớp trên cùng một offer. Kiểm tra thêm tìm tiếng Việt không dấu, đổi danh mục cha/con, tải thêm và quay lại sau khi xem sản phẩm. [Trang Khám phá](../apps/web/src/pages/Storefront.tsx) · [Dữ liệu mẫu](../apps/api/src/demo/seed.ts) · [Kiểm thử catalog](../apps/api/tests/catalog-plan.test.ts)

### B4 · Xem nhanh và minh họa hiệu ứng

- Thêm “Xem nhanh” cho thẻ. Desktop mở hộp xem thử, điện thoại mở bảng từ dưới. Tải chi tiết khi mở, giữ vị trí cuộn và bộ lọc khi đóng. Bên trong có preview, lựa chọn, giá và đường đến trang đầy đủ. Dùng chung logic lựa chọn/giá với trang sản phẩm. Tắt clip khi đóng, trả focus về đúng thẻ, mở/đóng được bằng bàn phím.
- Với overlay, dùng cùng một khung hình trước/sau áp hiệu ứng. Với preset AE, cho thấy kết quả trên đoạn tư liệu có quyền trình diễn. Cho phép so bằng hai ảnh hoặc thanh kéo có nhãn, hỗ trợ phím mũi tên. Cặp video dùng cùng mốc thời gian. Sản phẩm có một clip mẫu tiếp tục dùng gallery hiện tại.
- **Nghiệm thu** bằng một overlay có tư liệu gốc và một sản phẩm thiếu cặp so sánh. Trong quick view, đổi bản không hiện giá cũ. Đóng rồi mở sản phẩm khác không phát nhầm clip và không tải trước toàn bộ media so sánh của lưới. [Thẻ sản phẩm](../apps/web/src/components/ProductCard.tsx) · [Dialog dùng chung](../apps/web/src/components/Primitives.tsx) · [Trang chi tiết](../apps/web/src/pages/Product.tsx)

## 5. Đợt C · Hậu mãi, quản trị và tăng trưởng

### C1 · Từ đơn đã trả đến đúng file

Đưa khách từ đơn đã trả đến đúng mục vừa mua trong Thư viện. Hiện rõ chất lượng/release, dung lượng, hướng dẫn mở file và thành phần Bundle. Tận dụng grid/list, lịch sử yêu cầu tải và lựa chọn đã ghi nhớ đang có. Với file thiếu hoặc link hết hạn, cho lấy link mới hoặc mở ticket kèm ngữ cảnh đơn và file. Giữ hàng đợi hỗ trợ FIFO. Nghiệm thu bằng khách sở hữu 540p, khách mua Bundle và khách giữ release cũ. Sự kiện cấp link chỉ được ghi là **yêu cầu tải**. [Thư viện](../apps/web/src/pages/Library.tsx) · [Quyền và cập nhật](../apps/api/src/services/entitlements.ts) · [Hỗ trợ](../apps/api/src/services/support.ts)

### C2 · Một màn hình để Sang biết việc nào đang chờ

`/admin/overview` hiện trả cả tập đơn, sản phẩm, file, khách, ticket và hàng đợi. Tách số liệu tổng quan khỏi dữ liệu chi tiết có phân trang. Trên đầu trang đặt đơn báo chuyển lâu nhất, ticket đến trước, job media kẹt và thông báo gửi lỗi. Bấm một dòng mở đúng tác vụ kèm lịch sử. Đo thời gian mở Admin với 10.000 đơn thử.

Worker local đã có heartbeat, retry và kiểm tra file. Outbox đang lấy một mục cho mỗi lượt dispatch, có lease, retry tối đa 8 lần và khóa chống gửi lại cho email. Cron gọi mỗi phút, worker local cũng có đường xử lý khi rảnh. Đo tuổi bản ghi chờ lâu nhất, thời gian render, số lần thử và thời điểm worker liên lạc cuối. Khi backlog thực tế cần, cho claim theo lô nhỏ có giới hạn. Với trạng thái gửi Discord chưa chắc chắn, hiển thị khả năng trùng để Admin đối chiếu.

Diễn tập máy chạy FFmpeg tắt giữa job rồi bật lại, email lỗi tạm, hai bộ xử lý cùng hoạt động và phục hồi file đúng SHA-256. Kiểm tra đơn đã trả vẫn tải được dù thông báo đang chờ. Ghi dung lượng R2, lưu lượng preview, request, email và chi phí theo khối lượng sử dụng trước khi cân nhắc nâng gói. [Tổng quan Admin](../apps/web/src/admin/Admin.tsx) · [Thao tác vận hành](../apps/web/src/admin/Operations.tsx) · [Outbox](../apps/api/src/integrations/delivery.ts) · [Cloudflare runtime](../apps/api/src/cloudflare.ts) · [Worker](../apps/worker/src/main.ts)

### C3 · Link sản phẩm đẹp và số liệu đủ để quyết định

- Sinh tiêu đề, mô tả, ảnh Open Graph, canonical và sitemap từ bản sản phẩm công khai. Cấu hình hiện phục vụ SPA cho đường dẫn web. Chọn cách tạo HTML lúc publish hoặc trả HTML riêng cho route sản phẩm qua Worker, tùy chi phí đo được. Crawler mở link phải đọc được thẻ ngay trong HTML đầu tiên. Slug sai trả 404 thích hợp. Giữ đúng trạng thái sản phẩm ngừng bán, loại bản nháp và khu vực tài khoản khỏi sitemap.
- Theo dõi từng bước xem sản phẩm → chọn bản → vào checkout → tạo đơn → xác nhận thanh toán → cấp link tải lần đầu. Sự kiện thanh toán lấy từ server và đếm một lần theo đơn. Tách đơn 0 đồng khi tính doanh thu, tách môi trường demo. Báo cáo tổng hợp theo thiết bị, loại sản phẩm và nguồn vào. Loại email, mã giao dịch, URL đã ký và nội dung ticket khỏi dữ liệu phân tích.
- Đo tỷ lệ từ xem sản phẩm đến checkout, từ đơn có tiền đến xác nhận, thời gian chờ đối soát, và tỷ lệ đơn đã trả có yêu cầu tải đầu tiên. Ghi tử số, mẫu số và kỳ đo. Khi có ít đơn, dùng quan sát thao tác cùng phản hồi trực tiếp trước khi kết luận về chuyển đổi. [HTML hiện tại](../apps/web/index.html) · [Cấu hình route khi host](../apps/api/wrangler.jsonc) · [Quy tắc crawler](../apps/web/public/robots.txt) · [Ghi sự kiện](../apps/api/src/services/events.ts)

## 6. Phiếu nghiệm thu và quyết định mở bán

| Kiểm tra | Điều kiện đạt đề xuất |
| --- | --- |
| Web và khả năng thao tác | Tuyến mua chính hoạt động với VI/EN, Light/Dark, bàn phím, giảm chuyển động và tiết kiệm dữ liệu. Kiểm tra Chromium và WebKit, thêm một điện thoại thật cho chọn gói, nhập mã, sao chép thông tin thanh toán và tải file. |
| Tốc độ | Lặp phép đo lab trên cùng cấu hình và ghi cả độ dao động. Khi có đủ lượt truy cập, theo dõi phân vị 75 riêng cho mobile/desktop với LCP ≤ 2,5 giây, INP ≤ 200 ms và CLS ≤ 0,1. [Hướng dẫn Core Web Vitals](https://web.dev/articles/vitals) |
| Giá và quyền mua | Mua riêng giữ giỏ. Báo giá đổi phải được xác nhận lại. Đúng credit Bundle, đúng chính sách coupon và tổng VND. Refresh, retry và xác nhận lặp chỉ tạo một lần quyền tương ứng. |
| File và dữ liệu | Mỗi loại hàng pilot mở được bằng phần mềm mục tiêu. Có bằng chứng khôi phục database và file ở nơi cách ly, kiểm checksum, đối chiếu một đơn và tải lại bản cũ từ quyền đã cấp. |
| Sẵn sàng vận hành | Sang duyệt nội dung bán, giấy phép, hoàn tiền, quyền riêng tư, thông tin ngân hàng và ngân sách. Hộp thư, thông báo, backup và đầu mối xử lý ngoại lệ đã được thử trên môi trường được cấp. |
| Khi gặp sự cố | Lỗi trưng bày thì tắt tính năng mới hoặc quay về bản web đã xác minh. Lỗi tính tiền hoặc cấp quyền thì đóng nhận đơn mới bằng `checkoutEnabled`, giữ đường xử lý đơn đã tạo, thư viện và hỗ trợ. Đối chiếu order/payment/entitlement trước khi mở lại. Thay đổi database phát hành theo hai bước tương thích dữ liệu cũ. |

**48 giờ đầu.** Ngày đầu, ghi mốc ở A0 và thêm ca hồi quy Aurora/Blue Hour cho cả khách vãng lai và khách đã đăng nhập. Ngày thứ hai, bắt đầu tách lần mua riêng khỏi giỏ ở web và API, dựng bản bố cục mobile đầu tiên bằng chính Aurora và đo lại vị trí giá/nút. Trong hai ngày này, Sang có thể chọn bộ hàng bán thử và file gốc để vòng nghiệm thu tiếp theo dùng đúng sản phẩm sẽ giao.

**Quyết định cần Sang chốt khi triển khai** là bộ hàng bán thử, nội dung và phiên bản giấy phép, tài khoản staging được cấp, ngân sách thực tế và thời điểm cho phép mở bán. Việc thu hẹp khóa PostgreSQL, bổ sung cache hoặc tăng mức song song của worker được quyết định sau khi có số đo của shop.
