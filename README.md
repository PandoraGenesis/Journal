<div align="center">

<img src="logo.png" alt="English Journal logo" width="120">

# English Journal

**Nhật ký học tiếng Anh: luyện thi IELTS, từ vựng và phim**  
*A study journal for English learners: IELTS practice, vocabulary and movies*

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

**[Mở ứng dụng / Open the app](https://pandoragenesis.github.io/Journal/)**

[Tiếng Việt](#tieng-viet) • [English](#english)

</div>

---

<a id="tieng-viet"></a>

## Tiếng Việt

### Giới thiệu

English Journal là một trang web tĩnh để ghi lại quá trình học tiếng Anh của bạn. Ứng dụng chia thành ba mục chính: **IELTS** để theo dõi điểm luyện thi, **Vocabulary** để quản lý từ vựng theo bảng, và **Movies** để lưu lại các bộ phim đã xem. Ứng dụng dùng được ngay mà không cần tài khoản. Nếu muốn dùng trên nhiều thiết bị, bạn có thể đăng nhập Google để đồng bộ dữ liệu.

### Ba mục chính

#### IELTS

Bạn nhập điểm của từng bài làm, ứng dụng sẽ quy đổi band, tính trung bình và vẽ biểu đồ so với mục tiêu của từng kỹ năng.

| Tab | Nội dung ghi nhận |
| --- | --- |
| Cambridge | Cả bốn kỹ năng |
| VOL | Listening và Reading, tách riêng Paper và Online |
| YouPass Collect | Listening và Reading, mỗi kỹ năng một danh sách riêng |
| Simulation Test | Listening và Reading |
| Actual Test | Listening và Reading |
| Mock Test | Listening và Reading |
| Practice C | Listening và Reading |
| Others | Bài Listening và Reading lẻ (số câu đúng trên tổng số câu), cùng với Writing và Speaking |

- Trong mỗi bài, bạn có thể ghi ngày làm và ghi chú. Các ô bài làm có thể thêm hoặc xóa tùy ý.
- Thanh tìm kiếm phía trên các tab giúp tìm nhanh bài hoặc tựa đề.
- **Quy đổi và tính band.** Với Listening và Reading, bạn chỉ cần nhập số câu đúng trên 40. Với Writing và Speaking, bạn nhập điểm từng tiêu chí (TA, CC, LR, GR cho Writing và FC, LR, PR, GR cho Speaking). Band của một bài Writing hoặc Speaking được làm tròn xuống mức 0.5 gần nhất. Overall được làm tròn lên mức 0.5 gần nhất.
- **Theo dõi tiến độ.** Đầu trang hiển thị band hiện tại và band mục tiêu do bạn tự đặt, số bài đã làm theo từng kỹ năng, điểm trung bình của các mục và biểu đồ đường bay điểm số.
- **Tùy chỉnh mục tiêu.** Nút **Tùy chỉnh mục tiêu** cho phép đổi band hiện tại và band mục tiêu của từng kỹ năng, hoặc đặt lại mặc định.

#### Vocabulary

Mỗi mục con (ví dụ SAT, IELTS, Reading, Phrasal verb, Idiom) chứa được nhiều bảng từ vựng.

- **Thanh mục con.** Thêm, xóa, đổi tên, đổi màu và sắp xếp lại các mục. Các tab tự co lại và chia đều để luôn nằm trên một hàng, kể cả khi bạn thêm nhiều mục. Mỗi mục có thể tạo nhiều bảng và đặt tựa đề riêng cho từng bảng.
- **Cột chuẩn.** ID, Vocabulary, Phonetic, Part of Speech, Meaning, Definition, Synonym, Antonym, Example, Word, Revision, Check, Process, Complete và Bar. Bạn có thể ẩn hoặc hiện từng cột.
- **Tự động điền.** Phonetic (IPA), Definition, Synonym và Antonym được tra tự động từ [Free Dictionary API](https://dictionaryapi.dev/) và [Datamuse](https://www.datamuse.com/api/). Bạn có thể tra hàng loạt cho nhiều từ cùng lúc.
- **Theo dõi ôn tập.** Cột Process có 10 ô tick, cột Complete tính phần trăm hoàn thành và cột Bar đổi màu theo mức độ (dưới 40% đỏ, 40 đến 80% vàng, trên 80% xanh lá).
- **Nhập dữ liệu.** Nhập từ file `.csv`, `.tsv`, `.txt`, `.xlsx` hoặc từ link Google Sheet, thêm vào cuối bảng hoặc thay thế dữ liệu hiện có.
- **Độ rộng cột thủ công.** Kéo mép phải của tiêu đề cột để đổi độ rộng, nhấp đúp vào mép đó để cột tự vừa với nội dung dài nhất, hoặc dùng nút **Reset cột** để đưa tất cả về mặc định. Bảng giữ đúng độ rộng bạn đã đặt, không tự giãn theo nội dung.
- **Gộp ô ID.** Có chế độ gộp nhiều dòng liền nhau dưới cùng một ID.
- **Ôn tập.** Nút **Ôn tập** trên mỗi bảng mở màn hình ôn với hai chế độ: **Flashcard** (từ → nghĩa hoặc nghĩa → từ, bấm Space để lật, phím 1/2/3 để chấm Quên/Nhớ/Dễ) và **Quiz trắc nghiệm** (đoán nghĩa, đoán từ từ định nghĩa, điền từ vào câu ví dụ; đáp án sai lấy từ các từ khác trong bảng). Có thể lọc theo từ đến hạn, chưa hoàn thành hoặc tất cả, giới hạn số thẻ và xáo trộn.
- **Lịch ôn theo ngày.** Mỗi từ có ngày ôn kế tiếp (lặp lại ngắt quãng): Nhớ ôn lại sau 1, 3 ngày rồi dài dần; Dễ nhảy xa hơn; Quên ôn lại ngay. Nút **Ôn hôm nay (N)** gom các từ đến hạn của tất cả mục. Kết quả tự cộng ô **Process** (Nhớ +1, Dễ +2) nên cột Complete và Bar cập nhật theo. Lịch ôn được lưu cùng dữ liệu bảng, nằm trong sao lưu và đồng bộ.
- **Thu gọn bảng.** Nút ▾ cạnh tựa đề thu gọn bảng chỉ còn dòng tựa đề, bấm ▸ để mở lại. Trạng thái được lưu.

#### Movies

Mỗi bộ phim là một thẻ gồm số thứ tự, ảnh, tên phim, ngày xem (ngày, tháng, năm) và đánh giá 5 sao. Bạn có thể thêm hoặc xóa phim và tìm phim theo tên. Ảnh được thu nhỏ khi tải lên để dữ liệu đồng bộ không vượt giới hạn.

### Tính năng chung

**Sao lưu và khôi phục.** Nút **Sao lưu** tải toàn bộ dữ liệu (IELTS, Vocabulary và Movies) về máy dưới dạng file JSON. Nút **Khôi phục** nạp lại file đó và ghi đè dữ liệu đang có trên trình duyệt.

**Đồng bộ giữa các thiết bị.** Sau khi đăng nhập Google, dữ liệu được đồng bộ tự động qua Firestore. Khi dữ liệu trên máy và trên tài khoản khác nhau mà ứng dụng không tự quyết định được, bạn sẽ được chọn bản muốn giữ, và bản còn lại được tải về máy làm bản sao lưu.

**Cài đặt như ứng dụng.** Đây là một PWA, có thể thêm vào màn hình chính của điện thoại hoặc cài trên máy tính. Phần giao diện được lưu cache nên vẫn mở được khi mất mạng. Các tính năng tra từ và nhập từ Google Sheet cần có kết nối mạng.

### Chạy trên máy

Dự án không cần bước build và không cần cài dependency.

```bash
git clone https://github.com/PandoraGenesis/Journal.git
cd Journal
python -m http.server 8000
```

Sau đó mở `http://localhost:8000`. Bạn cũng có thể mở trực tiếp file `index.html`, nhưng khi đó không đăng nhập Google được và các tính năng PWA không hoạt động.

### Dùng Firebase của riêng bạn

Nếu bạn fork dự án, hãy tạo một Firebase project riêng:

1. Bật đăng nhập Google trong mục Authentication và tạo một Firestore database.
2. Thay giá trị của `FIREBASE_CONFIG` trong file `app.js`.
3. Thêm tên miền của trang vào danh sách Authorized domains.
4. Đặt Firestore Rules để mỗi người chỉ đọc và ghi được dữ liệu của chính mình:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### Lưu ý về dữ liệu

Khi chưa đăng nhập, dữ liệu chỉ nằm trong `localStorage` của trình duyệt đang dùng và sẽ mất nếu bạn xóa dữ liệu trình duyệt. Bạn nên sao lưu định kỳ.

Các khóa lưu dữ liệu có tiền tố `ielts-tracker-` là tên cũ của dự án. Hãy giữ nguyên tiền tố này, vì đổi đi sẽ làm mất dữ liệu đã lưu và khiến các bản sao lưu cũ không khôi phục được.

---

<a id="english"></a>

## English

### Overview

English Journal is a static web app for keeping a record of your English learning. It has three main sections: **IELTS** for tracking practice scores, **Vocabulary** for managing word tables, and **Movies** for logging the films you have watched. No account is required. Signing in with Google is optional and syncs your data across devices. The interface is in Vietnamese.

### The three sections

#### IELTS

You enter the score of each attempt, and the app converts it to a band, calculates averages and charts the results against your target for each skill.

| Tab | What you record |
| --- | --- |
| Cambridge | All four skills |
| VOL | Listening and Reading, with separate Paper and Online sets |
| YouPass Collect | Listening and Reading, each with its own list |
| Simulation Test | Listening and Reading |
| Actual Test | Listening and Reading |
| Mock Test | Listening and Reading |
| Practice C | Listening and Reading |
| Others | Individual Listening and Reading exercises (correct answers out of total), plus Writing and Speaking |

- Each attempt can have a date and a note, and you can add or remove attempts as needed.
- A search bar above the tabs finds tests and titles quickly.
- **Band conversion.** For Listening and Reading, enter the number of correct answers out of 40. For Writing and Speaking, enter a score for each criterion (TA, CC, LR, GR for Writing and FC, LR, PR, GR for Speaking). The band of a Writing or Speaking attempt is rounded down to the nearest 0.5. Overall scores are rounded up to the nearest 0.5.
- **Progress tracking.** The top of the page shows the current and target bands you set, the number of attempts per skill, section averages and score trend charts.
- **Custom goals.** The **Tùy chỉnh mục tiêu** button changes the current and target band of each skill, or resets them to the defaults.

#### Vocabulary

Each sub-section (for example SAT, IELTS, Reading, Phrasal verb, Idiom) can hold several vocabulary tables.

- **Sub-section bar.** Add, delete, rename, recolor and reorder sub-sections. The tabs shrink and spread evenly so they always stay on one row, even as you add more. Each sub-section can have several tables, each with its own title.
- **Standard columns.** ID, Vocabulary, Phonetic, Part of Speech, Meaning, Definition, Synonym, Antonym, Example, Word, Revision, Check, Process, Complete and Bar. Each column can be hidden or shown.
- **Auto-fill.** Phonetic (IPA), Definition, Synonym and Antonym are looked up automatically from the [Free Dictionary API](https://dictionaryapi.dev/) and [Datamuse](https://www.datamuse.com/api/). You can look up many words in one batch.
- **Revision tracking.** The Process column has 10 checkboxes, Complete shows the completion percentage, and Bar changes color by level (red under 40%, yellow from 40 to 80%, green above 80%).
- **Import.** Import from `.csv`, `.tsv`, `.txt`, `.xlsx` files or a Google Sheet link, appending to the table or replacing its data.
- **Manual column widths.** Drag the right edge of a column header to resize it, double-click the edge to fit the column to its longest content, or use **Reset cột** to reset them all to the defaults. The table keeps exactly the widths you set and does not stretch to fit its content.
- **ID merging.** Consecutive rows can be merged under a single ID.
- **Review.** The **Ôn tập** button on each table opens a review screen with two modes: **Flashcard** (word → meaning or meaning → word; Space to reveal, keys 1/2/3 to grade Forgot/Good/Easy) and **Multiple-choice quiz** (guess the meaning, guess the word from its definition, fill the blank in the example sentence; wrong options come from other words in the table). You can filter by due, incomplete or all words, limit the number of cards and shuffle.
- **Daily schedule.** Each word has a next review date (spaced repetition): Good comes back after 1, then 3 days and so on; Easy jumps further; Forgot comes back right away. **Ôn hôm nay (N)** gathers the due words from all sub-sections. Results add Process ticks automatically (Good +1, Easy +2), so Complete and Bar update too. The schedule is stored with the table data, so it is included in backups and sync.
- **Collapse tables.** The ▾ button next to the title folds a table down to its title row, and ▸ opens it again. The state is saved.

#### Movies

Each film is a card with a running number, an image, the title, the date watched (day, month, year) and a 5-star rating. You can add or delete films and search by title. Images are downsized on upload so that synced data stays within size limits.

### Shared features

**Backup and restore.** **Sao lưu** downloads all your data (IELTS, Vocabulary and Movies) as a JSON file. **Khôi phục** loads that file and overwrites the data in the current browser.

**Cross-device sync.** After Google sign-in, data syncs automatically through Firestore. When the local and account copies differ and the app cannot decide safely, you choose which one to keep, and the other is downloaded as a backup.

**Installable app.** The project is a PWA that can be added to a phone home screen or installed on a computer. The interface is cached, so it still opens offline. Word lookups and Google Sheet import need an internet connection.

### Run locally

There is no build step and there are no dependencies to install.

```bash
git clone https://github.com/PandoraGenesis/Journal.git
cd Journal
python -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` directly also works, but Google sign-in and PWA features will be unavailable.

### Use your own Firebase project

If you fork this repository, create your own Firebase project, enable Google sign-in, create a Firestore database, replace `FIREBASE_CONFIG` in `app.js`, add your domain to the Authorized domains list, and apply the Firestore Rules shown in the Vietnamese section above.

### Data note

Without signing in, data stays in the `localStorage` of the current browser and is lost if browser data is cleared. Back it up regularly.

Storage keys prefixed with `ielts-tracker-` use the project's former name. Keep the prefix as it is: changing it would orphan existing data and make old backups unrestorable.

---

## Cấu trúc thư mục / Project structure

```text
Journal/
├── index.html       # Markup
├── style.css        # Styles
├── app.js           # IELTS logic, storage, backup and sync
├── sections.js      # Switching between IELTS, Vocabulary and Movies
├── vocab.js         # Vocabulary section
├── movies.js        # Movies section
├── sw.js            # Service worker (offline cache)
├── manifest.json    # PWA manifest
├── logo.png
├── .gitignore
├── LICENSE
└── README.md
```

Khi sửa `index.html`, `style.css`, `app.js`, `sections.js`, `vocab.js`, `movies.js` hoặc `logo.png`, hãy tăng số phiên bản của `CACHE_NAME` trong `sw.js` để người dùng nhận được bản mới.

When you change `index.html`, `style.css`, `app.js`, `sections.js`, `vocab.js`, `movies.js` or `logo.png`, bump the `CACHE_NAME` version in `sw.js` so that users receive the update.

## Giấy phép / License

[MIT License](LICENSE)
