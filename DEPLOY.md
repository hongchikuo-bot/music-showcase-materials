# 部署資訊(2026-12-11)

| 項目 | 值 |
|---|---|
| 網站 | https://hongchikuo-bot.github.io/music-showcase-materials/ |
| GitHub repo | hongchikuo-bot/music-showcase-materials |
| Google Sheet | 1n05ULaQTqpmwKQgT42-25-QpskjsxE2RVw9IKKBtrSs |
| Drive 根資料夾 | 1kjUUTWjsSN1B6_ysdujvUn4KQVLmoI1p(Music Showcase 2027 演出素材) |
| Apps Script 專案 | 1ftAW4GudOtTDSr4kdpWtOSrOXfivH_4N-aKGMkBRDH9JqUNO5AK77yBj |
| 部署 ID | AKfycbywTBxnv1sbW7yJEN8ZBmq6tGc8XJGycvZVtqAZM8FomhvWXRffMRNqK_ocuGjskcFE |
| 執行網址 | https://script.google.com/macros/s/AKfycbywTBxnv1sbW7yJEN8ZBmq6tGc8XJGycvZVtqAZM8FomhvWXRffMRNqK_ocuGjskcFE/exec |

## 改版流程(不要新建部署,網址會變)

```bash
# 1. 改 apps-script/Code.gs 後,推一個新版本並更新既有部署
#    用 profile 的 google_token_script.json(含 script.projects / script.deployments)
#    PUT  /v1/projects/{scriptId}/content
#    POST /v1/projects/{scriptId}/versions
#    PUT  /v1/projects/{scriptId}/deployments/{deploymentId}
#       {"deploymentConfig":{"scriptId":..., "versionNumber":N, "manifestFileName":"appsscript"}}
```

## 前端注意

POST 不要設 `Content-Type`(會觸發 preflight,Apps Script 不處理 OPTIONS)。
fetch 預設送 `text/plain`,屬 simple request,可通。
