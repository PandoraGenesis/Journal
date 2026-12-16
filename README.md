<div align="center">

<img src="logo.png" alt="English Journal logo" width="120">

# English Journal

**Một nhật ký học tiếng Anh trực tiếp trên trình duyệt**<br>
*A browser-based study journal for English learners*

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

**[Mở ứng dụng / Open the app](https://pandoragenesis.github.io/Journal/)**

[Tiếng Việt](#tiếng-viet) • [English](#english)

</div>

---

<a id="tiếng-viet"></a>

## Tiếng Việt

English Journal là ứng dụng web tĩnh dùng để theo dõi và quản lý quá trình học tiếng Anh. Giao diện có ba mục chính:

1. **IELTS** — ghi điểm luyện thi, theo dõi mục tiêu và xem thống kê.
2. **Vocabulary** — quản lý từ vựng, tạo bảng, nhập dữ liệu và ôn tập ngắt quãng.
3. **Movies** — lưu phim đã xem, thể loại, ngày xem và đánh giá.

Ứng dụng không yêu cầu tài khoản. Dữ liệu được lưu trong trình duyệt; đăng nhập Google là tùy chọn để đồng bộ qua Firebase.

### IELTS

- Ghi, sửa, xóa và tìm kiếm các bài làm.
- Theo dõi band theo kỹ năng cùng biểu đồ tiến độ và trung bình từng mục.
- Tùy chỉnh band hiện tại, band mục tiêu hoặc đặt lại mặc định.
- Sử dụng các tab luyện tập: Cambridge, VOL, YouPass Collect, Simulation Test, Actual Test, Mock Test, Practice C và Others.
- VOL hỗ trợ riêng Paper và Online. YouPass Collect tách Listening và Reading.
- Writing hỗ trợ Task 1, Task 2 và Full Test.
- Speaking hỗ trợ các dạng Practice và Test.
- Others hỗ trợ ghi bài Listening/Reading bằng số câu đúng hoặc điểm Writing/Speaking.
- Các ô bài làm có thể thêm/xóa, kèm ngày làm và ghi chú.
- Các tab không còn dùng có thể ẩn và khôi phục lại trong giao diện.

Với Listening và Reading, nhập số câu đúng trên 40 để quy đổi band. Với Writing và Speaking, nhập điểm của từng tiêu chí để tính điểm bài làm. Overall và các kết quả trung bình được làm tròn theo quy tắc hiển thị trong ứng dụng.

### Vocabulary

- Thanh mục con dạng bảng tính với các mục mặc định như Speaking, SAT, IELTS, Reading, Writing, V-ACT, Đọc-hiểu, Phrasal verb, Preposition, Collocation và Idiom.
- Có thể thêm/xóa/đổi tên/đổi màu/sắp xếp mục con, tạo nhiều bảng và đặt tên từng bảng.
- Mỗi bảng có tối đa 15 cột: ID, Vocabulary, Phonetic, Part of Speech, Meaning, Definition, Synonym, Antonym, Example, Word, Revision, Check, Process, Complete và Bar, cùng nút xóa dòng.
- Phần của ID có thể gộp ở các dòng liền nhau.
- Kéo mép tiêu đề để đổi độ rộng cột, nhấp đúp để vừa nội dung, hoặc dùng nút đặt lại độ rộng.
- Chọn ẩn/hiện từng cột và thu gọn/mở rộng từng bảng.
- Tra nghĩa, IPA, từ đồng nghĩa và trái nghĩa tự động. Hỗ trợ tra hàng loạt cho một bảng.
- Nguồn tra từ gồm Free Dictionary API, Wiktionary và Datamuse.

#### Nhập dữ liệu

Mỗi mục con có thể nhập dữ liệu từ:

- File `.csv`
- File `.tsv`
- File `.txt`
- File `.xlsx`
- Link Google Sheet công khai

Khi đọc file, ứng dụng hiển thị bản xem trước và cho phép đưa dữ liệu vào bảng hiện có, thay thế bảng hoặc tạo các bảng mới.

#### Ôn tập

Nút **Ôn tập** trên mỗi bảng cung cấp Flashcard và Quiz trắc nghiệm.

- Flashcard có hai hướng: từ → nghĩa và nghĩa → từ.
- Quiz hỗ trợ đoán nghĩa, đoán từ và điền từ vào câu ví dụ.
- Có thể lọc từ đến hạn, chưa hoàn thành hoặc tất cả.
- Hỗ trợ giới hạn số thẻ và xáo trộn.
- Thời gian ôn dùng lịch ngắt quãng: **Quên** ôn lại ngay, **Nhớ** tăng khoảng cách 1, 3 ngày và tiếp tục, **Dễ** tăng khoảng cách dài hơn.
- Kết quả Nhớ thêm 1 ô Process; Dễ thêm 2 ô. Cột Complete và Bar cập nhật theo phần trăm đã hoàn thành.
- Màn hình kết quả hiển thị số thẻ đến hạn hôm nay và ngày mai.

### Movies

- Thêm/xóa phim, thu gọn thẻ hoặc đổi tên.
- Nhập tên, thể loại, ngày xem và đánh giá 1–5 sao.
- Chọn ảnh từ máy, dán bằng Ctrl+V hoặc kéo thả ảnh vào ô; ảnh được cắt 16:9 và nén trước khi lưu.
- Tìm theo tên, số thứ tự, thể loại, ngày hoặc mức sao.
- Bảng tổng hợp cho biết số phim theo từng thể loại.
- Hỗ trợ 16 thể loại: Action, Adventure, Animation, Comedy, Crime, Drama, Fantasy, History, Horror, Musical, Mystery, Romance, Sci-Fi, Thriller, War và Western.

### Sao lưu, khôi phục và đồng bộ

- **Sao lưu** tải toàn bộ dữ liệu được lưu bằng khóa `ielts-tracker-*` thành file JSON.
- **Khôi phục** nạp file JSON và ghi đè dữ liệu trong trình duyệt hiện tại.
- **Đăng nhập Google** kích hoạt đồng bộ dữ liệu qua Firestore.
- Khi dữ liệu trên máy và tài khoản khác nhau, ứng dụng yêu cầu chọn bản cần giữ.
- Bản không được chọn được tự động tải về máy dưới dạng file sao lưu.
- Đồng bộ tự chạy khi dữ liệu thay đổi và có thể gọi đồng bộ thủ công trong hộp tài khoản.

Dữ liệu chưa đăng nhập nằm trong `localStorage`. Xóa dữ liệu trình duyệt có thể làm mất dữ liệu nếu chưa có bản sao lưu.

### Cài đặt và chạy offline

Dự án là PWA:

- Có thể cài trên màn hình chính hoặc máy tính.
- File giao diện và tài nguyên cục bộ được cache để mở ứng dụng offline.
- Tra từ, tải Google Sheet và đồng bộ Firebase cần kết nối mạng.

## Chạy trên máy

Không cần build hoặc cài dependency:

```bash
git clone https://github.com/PandoraGenesis/Journal.git
cd Journal
python -m http.server 8000
```

Mở `http://localhost:8000`. Nếu mở trực tiếp `index.html`, đăng nhập Google và PWA có thể không hoạt động do giới hạn của trình duyệt.

## Cấu hình Firebase cho fork

1. Tạo Firebase project.
2. Bật Google Sign-In trong Authentication.
3. Tạo Firestore database.
4. Thay `FIREBASE_CONFIG` trong `app.js`.
5. Thêm tên miền GitHub Pages vào danh sách Authorized domains.
6. Đặt Firestore Rules chỉ cho phép người dùng truy cập tài liệu của chính họ:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;
    }
  }
}
```

## Cấu trúc thư mục

```text
Journal/
├── index.html       # Cấu trúc trang
├── style.css        # Giao diện và responsive
├── app.js           # IELTS, mục tiêu, sao lưu, Firebase và đồng bộ
├── sections.js      # Chuyển mục IELTS / Vocabulary / Movies
├── vocab.js         # Bảng từ vựng, nhập dữ liệu và ôn tập
├── movies.js        # Nhật ký phim
├── sw.js            # Service worker và cache offline
├── manifest.json    # Thông tin PWA
├── logo.png
├── .gitignore
├── LICENSE
└── README.md
```

Khi thay đổi `index.html`, `style.css`, `app.js`, `sections.js`, `vocab.js`, `movies.js` hoặc `logo.png`, tăng phiên bản `CACHE_NAME` trong `sw.js` để người dùng nhận bản cập nhật.

---

<a id="english"></a>

## English

English Journal is a static web app for tracking and managing an English-learning routine. It has three main sections:

1. **IELTS** — record practice scores, goals and progress.
2. **Vocabulary** — manage word tables, import data and use spaced repetition.
3. **Movies** — log watched films, genres, dates and ratings.

No account is required. Data is stored in the browser, while optional Google sign-in enables Firestore synchronization.

### IELTS

- Add, edit, delete and search practice attempts.
- Track band scores, targets, category averages and score charts.
- Customize or reset the current and target band for each skill.
- Use Cambridge, VOL, YouPass Collect, Simulation Test, Actual Test, Mock Test, Practice C and Others tabs.
- VOL separates Paper and Online formats; YouPass Collect separates Listening and Reading.
- Writing includes Task 1, Task 2 and Full Test.
- Speaking includes practice and test formats.
- Others includes individual Listening/Reading exercises and Writing/Speaking scores.
- Attempts can include dates and notes.
- Unused main tabs can be hidden and restored.

Listening and Reading scores use the number of correct answers out of 40. Writing and Speaking use component criteria for band calculation.

### Vocabulary

- Sheet-like sub-section tabs for Speaking, SAT, IELTS, Reading, Writing, V-ACT, Đọc-hiểu, Phrasal verb, Preposition, Collocation and Idiom.
- Sub-sections can be added, renamed, recolored, reordered and deleted.
- Each sub-section can contain multiple tables with individual titles.
- Tables support 15 standard columns plus a delete-row action.
- Consecutive rows can share a merged ID.
- Columns can be resized, auto-fitted, hidden or reset.
- Tables can be collapsed and expanded.
- IPA, definition, synonym and antonym fields can be looked up automatically, one word or one table at a time.

#### Import

Vocabulary data can be imported from CSV, TSV, TXT, XLSX or a public Google Sheet link. The app previews the parsed rows before adding them to an existing table, replacing a table or creating new tables.

#### Review

Each table has a **Ôn tập** review screen with Flashcard and Multiple-choice quiz modes.

- Flashcard supports word → meaning and meaning → word.
- Quiz supports meaning, word and example-sentence questions.
- Filters include due, incomplete and all words.
- Review count and shuffle options are available.
- Spaced repetition schedules Forgot cards for immediate review, Good cards after 1, 3 and longer intervals, and Easy cards with longer intervals.
- Good adds one Process tick; Easy adds two.
- Complete and Bar update from the Process progress.

### Movies

- Add, delete and collapse movie cards.
- Record title, genre, watch date and a 1–5 star rating.
- Upload and compress images before saving.
- Search by title, position, genre, date or rating.
- Summary cards show movie counts by genre.

### Backup, restore and sync

- **Sao lưu** exports all `ielts-tracker-*` browser data as JSON.
- **Khôi phục** imports JSON and overwrites the current browser data.
- Google sign-in enables automatic Firestore synchronization.
- If local and account data differ, the app asks which copy to keep.
- The discarded copy is downloaded as a backup file first.

Without sign-in, data stays in `localStorage` and can be lost if browser data is cleared.

### PWA and offline use

The app can be installed on a phone or computer. Core interface files are cached for offline use. Dictionary lookups, Google Sheets and Firebase synchronization require an internet connection.

### Run locally

```bash
git clone https://github.com/PandoraGenesis/Journal.git
cd Journal
python -m http.server 8000
```

Open `http://localhost:8000`. Opening `index.html` directly may disable sign-in and PWA behavior.

### Firebase setup for forks

Create a Firebase project, enable Google Sign-In, create Firestore, replace `FIREBASE_CONFIG` in `app.js`, add the deployment domain to Authorized domains and apply user-scoped Firestore Rules:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;
    }
  }
}
```

## Project structure

```text
Journal/
├── index.html
├── style.css
├── app.js
├── sections.js
├── vocab.js
├── movies.js
├── sw.js
├── manifest.json
├── logo.png
├── .gitignore
├── LICENSE
└── README.md
```

When changing `index.html`, `style.css`, `app.js`, `sections.js`, `vocab.js`, `movies.js` or `logo.png`, bump `CACHE_NAME` in `sw.js` so deployed users receive the update.

## License

[MIT License](LICENSE)
