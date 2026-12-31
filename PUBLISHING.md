# 發布與官方目錄

## GitHub 與 Codex 自訂市集

本專案採 MIT 授權。預先打包的 Plugin 位於 `plugins/arcgis-pro-mcp`，市集索引位於 `.agents/plugins/marketplace.json`。

```text
codex plugin marketplace add joshisman0925/arcgis-pro-mcp
codex plugin add arcgis-pro-mcp@joshisman-gis
```

安裝後執行 Plugin 的 setup skill，檢查 Pro、備份並安裝 Add-in。Node.js 20+ 必須事先安裝。請參考 INSTALL-PROMPT.md。既有手動 MCP 設定應先備份，完成驗證後只保留一個連線來源。

## Claude 組織 Plugin 庫（CECI）

`npm run build:plugin` 會另外產生 `.claude-plugin/plugin.json`：中文說明（適用 Pro 3.3–3.8、Add-in 須另外安裝）、內嵌 MCP 設定並使用 `${CLAUDE_PLUGIN_ROOT}`。Codex 用的 `.codex-plugin`、`.mcp.json` 不受影響。

- 2026-12-02 首次上架 0.3.2（PR #24 合併後於 main 建置），組織設定為免審直接上架；claude.ai 未對此 Plugin 執行安全掃描。
- 頁面：https://claude.ai/customize/plugins/plugin_01VTEKiZAwvQPNW6ZM86H4c1
- 安裝：`/plugin install arcgis-pro-mcp@claudeai-organization-library`
- 上架前驗證：`npm test`、`npm run test:plugin`、`claude plugin validate plugins/arcgis-pro-mcp`，以及 `claude --plugin-dir plugins/arcgis-pro-mcp mcp list` 確認只出現一個 `plugin:arcgis-pro-mcp:arcgis_pro_local` 且已連線。
- 更新：發新版（提升 plugin.json 版本）並重新建置後，由 Claude Code 的 PublishPlugin 以同名取代上架；Plugin 庫自行編號版本。Plugin 不含 Add-in 自動安裝，同事仍須經 setup skill 安裝。

## OpenAI 官方目錄

自訂市集可安裝不等於已通過官方目錄審核。目前包含 local MCP 的 desktop-only plugins 只接受已獲核准的合作夥伴；OpenAI organization 必須先列入允許名單，並完成發布者身分驗證。需要由組織管理者透過 OpenAI 聯絡窗口取得資格，再在平台提交。此專案沒有宣稱已取得資格或通過審核。

準備的 `arcgis-pro-mcp-plugin-0.3.1.zip` 以 Plugin 本身為根目錄，包含 portable manifest、MCP、skills、原生套件及授權。提交前再次確認入口網站對 ZIP 格式與本機 MCP 的最新規定。公開網址、隱私說明與 MIT 授權已包含在 manifest；沒有生命週期 hooks。審核者仍需 Windows、Node.js 和已授權的 ArcGIS Pro。

官方來源：

- https://developers.openai.com/plugins/build/plugins
- https://developers.openai.com/plugins/deploy/desktop-only
- https://developers.openai.com/plugins/deploy/submission

## 提交資格查核（2026-10-23，2026-10-30、2026-11-06 複查）

三條管道分開看，自訂市集可安裝不等於官方收錄：

| 管道 | 目前要求（官方來源） | 本專案狀態 |
| --- | --- | --- |
| OpenAI 官方 Plugin 目錄 | 本機 stdio MCP 只限核准合作夥伴：須由 OpenAI 窗口把 organization ID 列入允許名單，完成個人／企業身分驗證；入口網站選「Skills only」上傳含本機 MCP 設定的 ZIP。另需 logo／composerIcon、網站／支援／隱私／條款四個 HTTPS 網址、5 個正向與 3 個負向測試案例、可供審核者觀看的操作影片、release notes 與政策聲明；不可含 lifecycle hooks、apps 參照或憑證；每個 Plugin 只能一個 MCP Server。來源：[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only) | 套件結構、圖示、四個網址、單一 stdio MCP、無 hooks 已具備。**阻礙**：organization 未列入允許名單、身分驗證未完成（需使用者／組織管理者向 OpenAI 申請）；測試案例與 release notes 草稿已備於 [docs/submission](docs/submission/README.md)（尚未以測試 APRX 實跑），操作影片尚未錄製；資料編輯／儲存工具尚未真實驗收（見 LIVE-ACCEPTANCE.md） |
| MCP Registry | 只存 metadata：套件須先發布到公開 registry（npm 等），package.json 加 `mcpName`，以 `mcp-publisher` 送出 server.json（name 與 mcpName 相同、描述 ≤100 字元、transport stdio）；GitHub 登入時名稱須為 `io.github.<帳號>/…`。來源：[quickstart](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/quickstart.mdx) | 尚未發布 npm（package.json 為 private），也沒有 server.json。另需注意 MCP Server 單獨安裝不含 Pro Add-in，使用者仍須另外安裝 Add-in。是否發布 npm 套件需使用者決定 |
| 自訂市集（GitHub） | 本 repo 的 `.agents/plugins/marketplace.json`，見上方指令 | 可用；非官方收錄 |

2026-10-30 複查差異：四頁皆可開啟，資格與上述要求不變。官方明列測試案例欄位（正向 description、prompt、tools_triggered、expected_behavior；負向 description、prompt）、manifest 欄位上限（displayName／shortDescription ≤30 字元、defaultPrompt ≤3 則各 ≤128 字元）、圖示須為正方形且至少 48×48；審核憑證只能在入口網站填寫，ZIP 不可含 `test_credentials`／`reviewer_instructions`。原 shortDescription 52 字元超限，已縮短；`scripts/check-submission.mjs` 在 npm test 檢查上述規則。MCP Registry server.json schema 為 2025-12-11 版，仍需公開 npm 套件。

2026-11-06 複查差異：三頁皆可開啟，資格不變（本機 MCP 仍須允許名單）。新注意事項：(1) 既有「Skills only」Plugin 之後不能再加 MCP Server，第一次上傳的 ZIP 就必須含本機 MCP 設定；(2) 提交前須在乾淨的 ChatGPT 桌面版安裝並跑主要流程，上架後顯示「Desktop only」；(3) 提交者須為組織擁有者或具「Apps Management Write」權限，身分驗證在組織設定完成；(4) 審核帳號不能需要 MFA、簡訊／Email 驗證碼或私人網路；(5) 四個網址須公開可開且屬同一發布者，manifest 的 homepage／author.url 不能代替；(6) name ≤64 字元小寫與單一連字號，defaultPrompt 不可重複、不可 @mention；圖示 PNG／JPEG／WebP／SVG ≤5 MiB。submission 頁後段（欄位上限、審核流程）取自摘要，提交前於入口網站再確認。MCP Registry 仍標示預覽版，可能有破壞性變更或資料重設；`mcp-publisher validate` 可只驗證 server.json 不發布。

2026-11-13 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) 皆可開啟）：資格不變，本機 MCP 仍「limited to approved partners」，須以 organization ID 申請允許名單。差異：(1) release notes 改列為選填（publication.release_notes），草稿仍保留；(2) 新增網域驗證（`/.well-known/openai-apps-challenge`）、上架後每日重新掃描 MCP、每個 Plugin 同時只能有一個審核中提交；(3) 欄位上限 displayName／shortDescription 30、longDescription 4000、developerName 80；(4) MCP Registry 仍為預覽版，npm 型伺服器需公開 npm 套件、package.json `mcpName`（GitHub 驗證時以 `io.github.<user>/` 開頭）與相符的 server.json，description 上限 100 字元。submission 頁後段仍取自摘要，提交前於入口網站再確認。

2026-12-07 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) 皆可開啟）：資格不變，本機 MCP 仍只限核准合作夥伴，須把 organization ID 交給 OpenAI 窗口列入允許名單後才能以「Skills only」上傳含本機 MCP 設定的 ZIP。desktop-only 頁明列 stdio 設定使用 `type`／`command`／`args`／`cwd` 與 `${PLUGIN_ROOT}` 佔位字、依賴須打包；本 Plugin 的 `.mcp.json` 已符合。差異：(1) MCP Server 變更每日掃描、可手動 Rescan 且不需新 ZIP，但 metadata 或 skill 變更仍須上傳新 ZIP（新增 skill 屬此類）；(2) 審核退件以回覆 Email 申訴；(3) 翻譯暫不影響上架文字；(4) 只含 skills 的桌面 Plugin 才需 `requires_local_executor`，本 Plugin 含 MCP，不適用。MCP Registry 仍為預覽版，npm 型伺服器要求不變（公開 npm、`mcpName`、server.json schema 2025-12-11、描述 ≤100 字元）。submission 頁後段仍取自摘要，提交前於入口網站再確認。

2026-12-11 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) 皆可開啟；submission 頁後段仍取自摘要）：資格不變，本機 MCP 仍「limited to approved partners」，須以 organization ID 申請允許名單後以「Skills only」上傳 ZIP。待向 OpenAI 窗口確認：(1) submission 頁寫明「Skills-only plugins don't need MCP review cases or a demo recording」，而本機 MCP 也走「Skills only」入口，是否仍須 5 正／3 負案例與操作影片不明確，本專案先保留已備案例；(2) release notes 列在「Prepare」項目、未標選填，先保留草稿。新增細節：既有 skills-only Plugin 目前不能事後加入 MCP Server，首次提交就須含本機 MCP 設定；自動 MCP 掃描結果可在儀表板「Appeal」、申訴期間暫停自動更新；每日重新掃描描述的是 hosted MCP，對 stdio 是否適用未明說。MCP Registry 仍為預覽版，要求不變。

2026-12-18 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) 皆可開啟；submission 頁約後 15k 字元仍只取得摘要）：資格不變，desktop-only 頁仍寫明本機 MCP「limited to approved partners」，須把 organization ID 交給 OpenAI 窗口並等確認後才提交。先前列出的規則（網域驗證、每日掃描、同時一個審核、metadata／skill 變更需新 ZIP、Email／儀表板申訴、skills-only 不能事後加 MCP、不可含 hooks、每個 Plugin 只連一個 MCP、審核帳號不得需 MFA）在原文皆仍存在。差異：(1) 原文明寫只有組織擁有者能提交，其他成員需 Apps Management Write；(2) 新工具在審核通過前不可用，待審更新期間沿用上次核准的 metadata（主要描述 hosted MCP）；(3) 原文寫「plugin contains only skills」才省略 review 與 MCP 設定，本 Plugin 含本機 MCP，仍以需要 5 正／3 負案例與操作影片準備，待 OpenAI 窗口確認。MCP Registry 仍為預覽版，npm 型伺服器要求不變（公開 npm、`mcpName` 以 `io.github.<user>/` 開頭、server.json schema 2025-12-11、描述 ≤100 字元）。

2026-12-28 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry quickstart](https://modelcontextprotocol.io/registry/quickstart) 皆可開啟，三頁本次皆讀到全文）：資格不變，本機 MCP 仍「limited to approved partners」，須由 OpenAI 窗口把 organization ID 列入允許名單。確認事項：(1) MCP 審核案例須剛好 5 正／3 負，並需操作影片與 release notes；原文只寫「Skills-only plugins」免附，未說明經「Skills only」上傳的本機 MCP 是否適用，仍以需要準備；(2) 補記欄位上限：name 64、description 4000、author.name 120、keywords 最多 25、capabilities 最多 20 項各 120 字元、上架網址各 1024、點陣圖示每邊最多 4096 px；(3) 套件可宣告多個 MCP，但每個 Plugin 只能連接一個；(4) 公開的遠端 MCP 不支援 API key、固定 bearer token 或非空 headers（本專案為 stdio，不適用）。MCP Registry 仍為預覽版，要求不變。

2027-01-01 複查（[submission](https://developers.openai.com/plugins/deploy/submission)、[desktop-only](https://developers.openai.com/plugins/deploy/desktop-only)、[MCP Registry about](https://modelcontextprotocol.io/registry/about)、[quickstart](https://modelcontextprotocol.io/registry/quickstart)、[package-types](https://modelcontextprotocol.io/registry/package-types) 皆可開啟；submission 頁後段僅取得摘要）：資格不變，本機 MCP 仍「limited to approved partners」，須先由 OpenAI 窗口把 organization ID 列入允許名單；仍需 5 正／3 負案例、操作影片、release notes 與四個 HTTPS 網址。MCP Registry 仍為預覽版。**可行替代途徑**：Registry 除 npm 外也接受 MCPB 套件，server.json 的 `identifier` 網址須含「mcp」且須附 `fileSha256`（Registry 不驗證雜湊，由客戶端安裝前核對），因此可用公開的 GitHub Release 資產收錄，不必發布 npm 套件。本專案尚未製作 .mcpb，Release 下載網址與名稱規則也尚未以 `mcp-publisher validate` 驗證；使用者仍須另裝 Pro Add-in。是否採用由使用者決定。

下次查核時重新開啟以上連結，記錄差異與查核日期。

## 維護者建置與驗證

以 VSCode 建置工作產生 Add-in，然後執行 `Build portable plugin` 工作。F5 有協定、工具、真實 Pro、Plugin bundle 等驗證設定。測試只連接已開啟的 Pro；不會啟動或終止 Pro。

`scripts/package-release.ps1` 將 Plugin、Windows 市集版、獨立 Add-in 與 SHA256SUMS 寫入 `dist/`。Plugin 發行版本同步於 package.json 與 manifests；MCP Server 與 Add-in 依各自變更決定版本，原生套件校驗資訊必須符合實際 DLL／DAML。發布前跑完驗證並檢查 diff，避免加入私人 GIS 資料或 validation 報告。Release 建置會映射來源路徑並關閉 PDB；CI 的 `scripts/check-package-privacy.ps1` 檢查發布 DLL 不含本機絕對路徑。

## PR 與中央檢覈

從功能分支開 PR 至 `main`，不得直接推送。`.github/workflows/ci.yml` 與 `security.yml` 呼叫 `singi0771/ci-standards@v2`，沿用中央版更新；非 Python／Docker 專案關閉對應檢查，開啟 workflow lint 與所有中央安全掃描。Dependabot 管理 npm 與 GitHub Actions 更新。

另外的 Windows `Connector tests` 執行協定與工具模擬測試、隔離 Plugin 測試及 DLL 路徑檢查，不啟動 ArcGIS Pro。C# 完整建置與真實 Pro 驗證仍需本機 SDK／Pro，透過 VSCode 建置工作與 F5 執行；GitHub runner 不附帶 Esri SDK。

主分支的 required checks 應使用 GitHub 實際回報的 `ci / CI Gate`、`security / Security Gate` 與 `Connector tests`。要求 PR、對話已解決、禁止 force push／刪除，且不設 bypass actor。Required approvals 為 0，允許單人維護者經 PR 並通過檢查後合併；這不等同強制另一人審核。
