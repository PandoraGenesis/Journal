<div align="center">

<img src="logo.png" alt="IELTS Tracker logo" width="120">

# English Journal

**Nhật ký theo dõi tiến độ luyện thi IELTS**  
*A study logbook and progress tracker for IELTS preparation*

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

**[Mở ứng dụng / Open the app](https://pandoragenesis.github.io/IELTS_tracker/)**

[Tiếng Việt](#tieng-viet) • [English](#english)

</div>

---

<a id="tieng-viet"></a>

## Tiếng Việt

### Giới thiệu

IELTS Tracker là một trang web tĩnh dùng để ghi lại kết quả luyện thi IELTS và theo dõi sự tiến bộ theo thời gian. Bạn nhập điểm của từng bài làm, ứng dụng sẽ quy đổi band, tính trung bình và vẽ biểu đồ so với mục tiêu của từng kỹ năng. Ứng dụng dùng được ngay mà không cần tài khoản. Nếu muốn dùng trên nhiều thiết bị, bạn có thể đăng nhập Google để đồng bộ dữ liệu.

### Các mục luyện tập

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

Trong mỗi bài, bạn có thể ghi ngày làm và ghi chú. Các ô bài làm có thể thêm hoặc xóa tùy ý.

### Tính năng

**Quy đổi và tính band.** Với Listening và Reading, bạn chỉ cần nhập số câu đúng trên 40. Với Writing và Speaking, bạn nhập điểm từng tiêu chí (TA, CC, LR, GR cho Writing và FC, LR, PR, GR cho Speaking). Band của một bài Writing hoặc Speaking được làm tròn xuống mức 0.5 gần nhất. Overall được làm tròn lên mức 0.5 gần nhất.

**Theo dõi tiến độ.** Đầu trang hiển thị band hiện tại và band mục tiêu do bạn tự đặt, số bài đã làm theo từng kỹ năng, điểm trung bình của các mục và biểu đồ đường bay điểm số.

**Tùy chỉnh mục tiêu.** Nút **Tùy chỉnh mục tiêu** cho phép đổi band hiện tại và band mục tiêu của từng kỹ năng, hoặc đặt lại mặc định.

**Sao lưu và khôi phục.** Nút **Sao lưu** tải toàn bộ dữ liệu về máy dưới dạng file JSON. Nút **Khôi phục** nạp lại file đó và ghi đè dữ liệu đang có trên trình duyệt.

**Đồng bộ giữa các thiết bị.** Sau khi đăng nhập Google, dữ liệu được đồng bộ tự động qua Firestore. Khi dữ liệu trên máy và trên tài khoản khác nhau mà ứng dụng không tự quyết định được, bạn sẽ được chọn bản muốn giữ, và bản còn lại được tải về máy làm bản sao lưu.

**Cài đặt như ứng dụng.** Đây là một PWA, có thể thêm vào màn hình chính của điện thoại hoặc cài trên máy tính. Phần giao diện được lưu cache nên vẫn mở được khi mất mạng.

### Chạy trên máy

Dự án không cần bước build và không cần cài dependency.

```bash
git clone https://github.com/PandoraGenesis/IELTS_tracker.git
cd IELTS_tracker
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

---

<a id="english"></a>

## English

### Overview

IELTS Tracker is a static web app for logging IELTS practice results and following your progress over time. You enter the score of each attempt, and the app converts it to a band, calculates averages and charts the results against your target for each skill. No account is required. Signing in with Google is optional and syncs your data across devices. The interface is in Vietnamese.

### Practice sections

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

Each attempt can have a date and a note, and you can add or remove attempts as needed.

### Features

**Band conversion.** For Listening and Reading, enter the number of correct answers out of 40. For Writing and Speaking, enter a score for each criterion (TA, CC, LR, GR for Writing and FC, LR, PR, GR for Speaking). The band of a Writing or Speaking attempt is rounded down to the nearest 0.5. Overall scores are rounded up to the nearest 0.5.

**Progress tracking.** The top of the page shows the current and target bands you set, the number of attempts per skill, section averages and score trend charts.

**Custom goals.** The **Tùy chỉnh mục tiêu** button changes the current and target band of each skill, or resets them to the defaults.

**Backup and restore.** **Sao lưu** downloads all your data as a JSON file. **Khôi phục** loads that file and overwrites the data in the current browser.

**Cross-device sync.** After Google sign-in, data syncs automatically through Firestore. When the local and account copies differ and the app cannot decide safely, you choose which one to keep, and the other is downloaded as a backup.

**Installable app.** The project is a PWA that can be added to a phone home screen or installed on a computer. The interface is cached, so it still opens offline.

### Run locally

There is no build step and there are no dependencies to install.

```bash
git clone https://github.com/PandoraGenesis/IELTS_tracker.git
cd IELTS_tracker
python -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` directly also works, but Google sign-in and PWA features will be unavailable.

### Use your own Firebase project

If you fork this repository, create your own Firebase project, enable Google sign-in, create a Firestore database, replace `FIREBASE_CONFIG` in `app.js`, add your domain to the Authorized domains list, and apply the Firestore Rules shown in the Vietnamese section above.

### Data note

Without signing in, data stays in the `localStorage` of the current browser and is lost if browser data is cleared. Back it up regularly.

---

## Cấu trúc thư mục / Project structure

```text
IELTS_tracker/
├── index.html       # Markup
├── style.css        # Styles
├── app.js           # App logic, storage and sync
├── sw.js            # Service worker (offline cache)
├── manifest.json    # PWA manifest
├── logo.png
├── .gitignore
├── LICENSE
└── README.md
```

Khi sửa `index.html`, `style.css`, `app.js` hoặc `logo.png`, hãy tăng số phiên bản của `CACHE_NAME` trong `sw.js` để người dùng nhận được bản mới.

When you change `index.html`, `style.css`, `app.js` or `logo.png`, bump the `CACHE_NAME` version in `sw.js` so that users receive the update.

## Giấy phép / License

[MIT License](LICENSE)
