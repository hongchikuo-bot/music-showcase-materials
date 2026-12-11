# Music Showcase 2027 · 演出素材上傳

線上:https://hongchikuo-bot.github.io/music-showcase-materials/

> ⚠️ 後端(`API_URL`)還沒填之前,頁面會顯示「尚未連線後端」,**先不要發給家長**。

表演者自助上傳「投影字卡」所需素材的網站。

## 檔案

```
index.html            前端(單檔,中英雙語,資料已內嵌)
apps-script/Code.gs   Google Apps Script 後端(存到 Drive + 記錄到 Sheet)
mock_server.py        本機測試用(不需要 Google 帳號)
```

## 部署(約 10 分鐘)

### 1. 建 Google Sheet
新增一個空白試算表,命名:`Music Showcase 2027 素材紀錄`

### 2. 建 Apps Script
該試算表 → **擴充功能 → Apps Script** → 刪掉預設內容 → 貼上 `apps-script/Code.gs` 全文 → 儲存

### 3. 部署
**部署 → 新增部署作業 → 類型:網頁應用程式**
- 執行身分:**我**
- 存取權:**任何人**
→ 部署 → 複製 `/exec` 網址

### 4. 填入網址
打開 `index.html`,把第 123 行:

```js
const API_URL = "__API_URL__";
```

改成剛才複製的 `/exec` 網址,存檔。

### 5. 上線(可選)
推到 GitHub Pages(建議開一個**新的** repo,例如 `music-showcase-materials`)。

> ⚠️ 這個頁面會公開列出表演者姓名。若不想公開,可在 GitHub repo 設定為私人 + 只給群組連結,
> 或改放到需要登入的空間。

## 後端行為

- 首次上傳會自動建立 Drive 資料夾 `Music Showcase 2027 演出素材`
- 每位表演者一個子資料夾
- 檔名格式:`<欄位>_<原檔名>`,例如 `photo1_IMG_1234.jpg`
- 同一欄位重複上傳 → 舊檔自動刪除,只留最新
- Sheet「上傳紀錄」記錄:時間 / 表演者 / 欄位 / 檔名 / 大小 / 連結

## 欄位

| slot | 說明 | 必填 | 上限 |
|------|------|------|------|
| photo1 | 照片 1(主要) | ✅ | 15 MB |
| photo2 / photo3 | 照片 2、3 | | 15 MB |
| childhood | 小時候照片 | | 15 MB |
| practice1 / practice2 | 排練／生活照 | | 15 MB |
| video | 演出影片 | | 25 MB(超過請用 LINE 傳) |

文字欄位(存在 Script Properties):
- `name_en` 投影用英文名
- `name_zh` 中文姓名
- `tagline_zh` / `tagline_en` 想對觀眾說的話(中英各一,選填,一兩句)
- `consent` 肖像使用同意

## 本機測試

```bash
python3 mock_server.py 8791
# 開啟 http://127.0.0.1:8791/
```

測試時把 `API_URL` 暫時改成 `http://127.0.0.1:8791/`,測完記得改回。
上傳的檔案會存在 `_uploads/`。

## 素材規格(給表演者)

- 照片:手機原檔,JPG/PNG,長邊 ≥2000px,橫式優先,清楚臉部
- **不要**:截圖、濾鏡、貼圖、多人合照
- 影片:H.264 MP4,1080p,60 秒內
