# 維護紀錄

## 2026-10-20 — 工具外部存取宣告

- 起始工作目錄乾淨；已讀主要使用、安全、相容性與發布文件、launch.json，以及最近三筆 commit。專案搜尋未發現 AGENTS.md；遵守聊天提供的全域 F5 規則。
- 發現：server.mjs 對全部工具設定 openWorldHint=false，但 add_layer 支援 HTTPS 服務，既有安全文件也明示遠端圖層可能接觸 GIS 服務。這是信任邊界提示不準確，未證實可利用漏洞。
- 修正：只有 list_sessions、ping、list_geoprocessing_tools 保留 false，其餘保守設為 true。未修改工具參數、後端操作或其他安全提示。
- test-tools.mjs 新增 38 工具在 legacy/auto 模式的外部存取宣告斷言；SECURITY.md 補上宣告語意及官方依據。
- 靜態核對：檢查註冊迴圈、兩種協定的現有測試結構與建置來源；完成 git diff --check。這不是執行期驗證。
- 未執行：本次無可用 VSCode F5 控制，因此協定／工具／Plugin 測試未跑，不能宣稱通過。需要 F5「Connector — expanded tools tests」及「Connector — protocol and pipe tests」。
- 發布狀態：僅修改原始碼及文件；尚未重建或更新 plugins/arcgis-pro-mcp 的 bundle、安全文件副本及 dist，未變更版本、未提交、未推送或發布。
- 下一步：先完成上述 F5 驗證，使用 VSCode「Build portable plugin」工作重建，再 F5「Connector — isolated plugin bundle test」；之後檢查打包差異。另需整理 TOOLS.md／LIVE-ACCEPTANCE.md 與 README 的驗收狀態差異。

## 2026-10-20（Claude 排程首次執行）— Plugin bundle 同步與漂移檢查

- 接續上一筆未提交的 openWorldHint 修正（server.mjs、test-tools.mjs、SECURITY.md），確認屬於本維護工作後一併提交。
- 以專案建置腳本（同 VSCode 工作「Build portable plugin」）重建 plugins/arcgis-pro-mcp；差異只有 server.bundle.mjs 的宣告邏輯與 SECURITY.md 副本，esbuild 輸出穩定。
- test-plugin.mjs 新增：bundle 內 38 工具 openWorldHint 與原始碼規則一致；預設來源時 LICENSE、PRIVACY、SECURITY、TOOLS、COMPATIBILITY、INSTALL/UPDATE-PROMPT 副本須與根目錄相同，避免原始碼修正未進入套件。
- 靜態驗證：node --check 三個檔案通過；cmp 確認 7 份文件副本與根目錄一致；bundle 含新宣告邏輯。
- 未執行：本機 F5（expanded tools／protocol／isolated plugin）未跑。執行期驗證依 PR CI（windows-latest：npm test、npm run test:plugin、套件隱私檢查）。
- 版本：未變更版本號，CHANGELOG 列於 Unreleased；未發版（Add-in 未變更，需累積更多變更並完成 F5 後再評估）。
- 觀察：scripts/build-plugin.mjs 的 checksums.json 版本寫死 0.3.1、Plugin 為 0.3.2；Add-in 本身仍為 0.3.1，判定為刻意區分，下次發版時再統一來源。
- 下一步：P0 Pipe 存取控制與路徑驗證審查；同步 TOOLS／LIVE-ACCEPTANCE／README 驗收描述。

## 2026-10-20 — main CI 紅燈：list_sessions 在 MCP 用戶端環境下 20–30 秒

- PR #3 合併（e0e4da7）後 main 的 Connector tests 失敗，重跑仍失敗；test:plugin 的 list_sessions 約 30 秒逾時。
- 排除冷啟動：CI 直接啟動同一命令只需 0.4–3 秒。test-plugin 計時：connect 123 ms、listTools 22 ms、list_sessions 22–30 秒。
- PR #4 分支暫時加入 CI 診斷（合併前已移除）。以 MCP SDK StdioClientTransport 的環境變數白名單啟動時：exit 0.2–2 秒；Get-Process 20–42 秒；Select-Object／ConvertTo-Json 約 20 秒；Get-Command ConvertTo-Json 剛好 20003 ms。完整環境同命令約 0.3 秒。
- 中途嘗試補預設 PSModulePath、或只留 System32 模組路徑，CI 仍 30 秒，已撤回。結論：白名單環境下自動載入 Microsoft.PowerShell.Management／Utility 模組會卡約 20 秒，確切缺少的變數未定位。本機因快取無法重現（約 0.3–0.5 秒）。
- 影響：使用相同白名單環境的實際 MCP 用戶端也可能每次 list_sessions 需 20–30 秒或逾時，不只 CI。
- 修正：server.mjs 探測改用 [Diagnostics.Process]::GetProcessesByName 與語言內建語法，不呼叫任何 cmdlet；每行輸出「PID:Base64(UTF-8 標題)」，Node 端解析，非預期輸出回報錯誤。逾時與失敗回傳可行動訊息，逾時維持 30 秒。本機實跑 0.3 秒；以 explorer 代換驗證標題解碼。
- 測試：test-tools.mjs 以假 exec 驗證逾時、失敗、中文標題、空標題、空輸出、非預期輸出，並確認命令不含 cmdlet；test-plugin.mjs 記錄各階段計時，並要求 list_sessions 在白名單環境下少於 10 秒。
- 已重建 Plugin bundle；node --check 通過。本機 F5 未跑，以 PR CI 驗證。

## 2026-10-22（Claude 排程）— outputPath Win32 別名路徑強化

- 起始：main 落後 origin 2 筆（PR #2 dependabot 合併），已 fast-forward；未追蹤 docs/claude-schedule-handoff.md 保留不提交。
- P0 審查 Pipe 與路徑：Named Pipe 已使用 PipeOptions.CurrentUserOnly、單一連線、10 秒讀取期限與 1 MiB 上限，未發現需修正項。
- 發現：tools.mjs 的 outputPath 只檢查磁碟代號開頭與 `..`。`D:/x/a.txt:s.png`（替代資料流）、`D:/exports/NUL.png`（保留裝置）、`D:/a/b.png.`（結尾句點被 Win32 去除）都能通過，Add-in NewOutput 的 File.Exists 也擋不住寫入既有檔案的資料流，可繞過「只寫新檔」規則。
- 修正：新增 outputPathProblem()，export_map／export_layout／run_geoprocessing 共用；拒絕 UNC／裝置前綴、`..`、`.`、空片段、結尾句點／空白、`: < > " | ? *` 與控制字元、CON/PRN/AUX/NUL/COM*/LPT*/CONIN$/CONOUT$。Add-in 未修改（不需重新編譯或發 Add-in）。
- 測試：test-tools.mjs 新增 4 筆經 MCP 的拒絕案例，以及 6 筆允許／19 筆拒絕的純函式案例；validation 報告加 outputPathRules。
- 證據：node --check（tools、test-tools、bundle）通過；git diff --check 乾淨；以臨時腳本直接呼叫 outputPathProblem 純函式，6 允許／23 拒絕全部符合預期（非完整測試套件）。已用 build-plugin 重建，bundle 與 SECURITY.md／TOOLS.md 副本一致。
- 未執行：本機 F5「Connector — expanded tools tests」、「protocol and pipe tests」、「isolated plugin bundle test」未跑，以 PR CI（windows-latest）驗證。
- 已知限制（已寫入 SECURITY.md）：對應網路磁碟機代號仍視為本機；Add-in NewOutput 未重複片段規則。
- 下一步：Add-in NewOutput 補同等檢查與 DriveType.Network 拒絕（需 Pro SDK 建置、隨下次 Add-in 版本發布）；依賴與供應鏈巡檢（npm audit 結果紀錄）；同步 TOOLS／LIVE-ACCEPTANCE／README 驗收描述。

## 2026-10-23（Claude 排程，週五）— 供應鏈 lockfile 檢查、驗收文件同步、官方資格查核

- 起始：main 與 origin 同步、無開啟中 PR、最近 main CI／Security Scan 皆成功；未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。
- 依賴巡檢：`npm audit --registry=https://registry.npmjs.org/` 0 漏洞（prod 1、dev 178）。`npm outdated` 只有 dev 依賴 @modelcontextprotocol/inspector 2.11.0 → 2.12.0，交 Dependabot（7 天冷卻）處理，不手動升。觀察：本機 npm 使用者設定 registry 為 `http://registry.npmjs.org/`（明文），audit 回 426；repo lockfile 不受影響，但建議使用者把本機設定改回 https。
- 新增 scripts/check-lockfile.mjs：每個 lock 套件須 `https://registry.npmjs.org/` 來源與 sha512 integrity、lockfileVersion ≥ 2；接到 `npm test` 最前面（CI Connector tests 會執行）。test-tools.mjs 加 1 筆允許、7 筆拒絕（HTTP、git+ssh、其他網域、`registry.npmjs.org.evil.example`、缺 resolved、sha1、lockfile v1）。SECURITY.md 補說明。
- 驗收文件同步：依本機 validation-live.json（2026-10-16，Add-in 0.3.1，唯讀 PASS、未寫入）與 validation-live-safe.json（28 個工具 PASS、未存專案／未改資料），更新 TOOLS.md「驗證界線」與 LIVE-ACCEPTANCE.md 狀態表；明列未驗收：update_attributes、create_feature、save_edits、save_project、export_layout。validation 報告仍不入版控，文件不含其中私人路徑。
- 官方查核（2026-10-23）：寫入 PUBLISHING.md「提交資格查核」表。OpenAI 本機 MCP 仍限允許名單合作夥伴；submission 頁新列 5 正／3 負測試案例、審核影片、release notes、logo／composerIcon、四個 HTTPS 網址。MCP Registry 需先發布公開 npm 套件並加 mcpName／server.json。
- 證據：`node scripts/check-lockfile.mjs` 對實際 lockfile 通過（181 套件）；scratchpad 臨時腳本直接呼叫 lockfileProblems 純函式，1 允許／7 拒絕符合預期；node --check（test-tools、check-lockfile）通過；build-plugin 重建後 TOOLS.md、SECURITY.md 副本 cmp 一致，bundle 無差異。
- 未執行：本機 F5「Connector — expanded tools tests」「protocol and pipe tests」「isolated plugin bundle test」未跑，以 PR CI（windows-latest）驗證。
- 版本：未變更版本、未發版（只有文件與測試，無可發布執行期變更）。
- 下一步：撰寫官方審核用 5 正／3 負測試案例與 release notes 草稿；Add-in NewOutput 同等路徑檢查（需 Pro SDK）；隔離專案驗收編輯／儲存／export_layout（需使用者提供拋棄式 APRX＋F5）。

## 2026-10-30（Claude 排程，週五）— 官方審核測試案例與 manifest 上限檢查

- 起始：main 與 origin 同步、無開啟中 PR、main 最近 CI／Security Scan 成功；未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。
- 依賴巡檢：`npm audit --registry=https://registry.npmjs.org/` 0 漏洞。`npm outdated`：@modelcontextprotocol/server、client 2.3.1 → 2.4.0（server 為執行期依賴，次版更新），inspector 2.11.0 → 2.13.0；交 Dependabot（7 天冷卻）處理，不手動升。
- 官方查核（2026-10-30）：submission、desktop-only、build/plugins、MCP Registry quickstart 四頁皆可開啟；資格不變（本機 MCP 仍限允許名單合作夥伴）。新明列測試案例欄位格式與 manifest 欄位上限，寫入 PUBLISHING.md。submission 頁內容較長，後段欄位上限取自摘要，提交前需在入口網站再確認。
- 發現：plugin.json 的 shortDescription 為 52 字元，超過官方 30 字元上限，入口網站可能拒收。已縮為「ArcGIS Pro maps and GIS tools」（29 字元），重建 Plugin，bundle 只有兩份 manifest 變動。
- 新增 docs/submission/review-test-cases.json（5 正：列圖層、讀選取屬性、暫時分級設色並還原、匯出新 PNG、Buffer 至新輸出；3 負：任意 Python、覆寫既有匯出、刪除全部圖徵並靜默儲存）、docs/submission/README.md（release notes 草稿、測試資料需求、剩餘條件）。
- 新增 scripts/check-submission.mjs 並接進 `npm test`；test-tools.mjs 加 7 筆 manifest 拒絕與 6 筆案例拒絕案例。
- 證據：`node scripts/check-submission.mjs` 修正前回報 shortDescription 52 > 30，修正後通過；scratchpad 臨時腳本直接呼叫純函式 15 項全部符合預期；node --check（test-tools、check-submission）通過。
- 未執行：本機 F5「Connector — expanded tools tests」「isolated plugin bundle test」未跑，以 PR CI（windows-latest）驗證。測試案例尚未以拋棄式 APRX 實跑。
- 版本：未變更版本、未發版（manifest 文字與文件／檢查變更）。
- 下一步：建立拋棄式測試 APRX 後實跑案例並錄影（需使用者＋Pro）；Add-in NewOutput 同等路徑檢查（需 Pro SDK）；評估 GIS skill（P2）。

## 2026-10-30（使用者授權自建拋棄式 APRX）— 審核用 fixture 產生腳本

- 使用者明確授權自行建立拋棄式 APRX。新增 scripts/create-review-fixture.py（arc_env ArcPy 3.3），以 Pro 內建 Blank.aprx 另存 D:/review/review.aprx，刪除範本空地圖與 createMap 自動加入的線上底圖，建立 Review Map、Review Layout，及 review-data.gdb（Roads 6、Parcels 16、Wells 8，TWD97 TM2 合成資料）、空的 scratch.gdb、exports/existing-report.pdf。
- 安全：只寫入 --root；非空且無標記檔的資料夾拒絕（以 scratchpad 內放有使用者檔案的資料夾實測，檔案未被動到）；已有 fixture 需 --replace。
- 證據：實際產生 D:/review；ArcPy 回讀只有 Review Map／Review Layout、三圖層來源皆指向 review-data.gdb、無底圖、Area 為 Double、預設 gdb 為 scratch.gdb、PDF 7813 bytes、Buffer／PNG 輸出目標不存在。
- 未執行：5 正／3 負實跑。目前 Pro 開的是使用者專案（05_Guoyingkeng_Shengfukeng），不在使用者專案上操作；需在 Pro 開啟 review.aprx 後實跑。

## 2026-11-02（使用者開啟 review.aprx 後要求實跑）— 審核案例真實 Pro 實跑

- 使用者在 Pro 開啟 D:/review/review.aprx。list_sessions 有兩個 Pro（使用者專案與 review），以 get_project_state 確認 104660 為 D:\review\review.aprx 後才操作；另一個 Pro 未操作。
- 結果：5 正／3 負全部 PASS，明細寫入 docs/submission/README.md「實跑結果」。輸出以 ArcPy 唯讀核對：Buffer 8 面、WKID 3826、面積 31416 m²；PNG 1920×1080；既有 PDF 未被覆寫。
- 發現（非缺陷）：開專案後無作用中地圖，需 activate_map；選取未隨專案保留，案例 2 改以 select_features 建立選取。editingEnabled 由 false 變 true，無待存編輯。
- 清理：清除 Roads 選取；未儲存 APRX。D:/review 內留下 map-overview.png 與 wells_buffer_100m，下次以 --replace 重建。
- 這是直接呼叫 MCP 工具的實測，不是 F5 自動測試；未經 ChatGPT 用戶端與審核影片。
- 下一步：錄製審核影片（使用者）；Add-in NewOutput 路徑檢查（需 Pro SDK）；GIS skill 評估。

## 2026-11-06（Claude 排程，週五）— Add-in 端 outputPath 規則與網路磁碟機拒絕

- 起始：main 與 origin 同步；開啟中 PR 只有 Dependabot #10（inspector 2.11.0 → 2.12.0，CI 全綠、落後 main）；main 最近 CI／Security Scan 成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。
- 依賴巡檢：npm audit 0 漏洞。npm outdated：@modelcontextprotocol/server、client 2.3.1 → 2.4.0，inspector → 2.13.0，交 Dependabot 處理。
- 問題：MCP 端 outputPath 已擋 Win32 別名路徑，但 Add-in NewOutput 只檢查完整路徑與非 UNC；同帳號程式直接呼叫 Named Pipe 可繞過，且對應網路磁碟機（`Z:` → `\\server\share`）被當本機。
- 修正：新增 addin/OutputPath.cs（純函式、無 ArcGIS 相依），在 GetFullPath 正規化前套用與 tools.mjs 相同規則；正規化後以 DriveInfo 拒絕 Network 與 NoRootDirectory 磁碟。NewOutput 改呼叫它（export_map／export_layout／run_geoprocessing 共用）。
- 測試：新增 tests/OutputPathTests（net8.0 主控台程式，只連結 OutputPath.cs）：6 允許、25 拒絕、null、6 種磁碟類型，共 37 項；CI Connector job 加 actions/setup-dotnet v6.0.0（SHA 釘選；v6.1.0 發布僅 3 天，未採用）後執行。
- 證據：本機 dotnet run tests/OutputPathTests 37 項通過；dotnet build addin/Connector.csproj -c Release 對本機 Pro DLL 編譯 0 警告 0 錯誤（未重新打包 esriAddinX）；npm test 通過；npm run test:plugin 通過（list_sessions 759 ms）；build-plugin 重建，只有 SECURITY.md 副本變更；git diff --check 乾淨。
- 未執行：未把新 DLL 安裝進 Pro 實測（需要重新打包、關閉／重開 Pro 安裝 Add-in，屬使用者環境操作）；VSCode F5 未操作（排程無人值守，以一次性終端指令執行）。
- 官方查核（2026-11-06）：submission、desktop-only、MCP Registry quickstart 三頁可開啟，資格不變；差異寫入 PUBLISHING.md（Skills only 之後不能再加 MCP、須乾淨桌面安裝測試、提交者權限、審核帳號無 MFA、網址須同一發布者等）。
- 版本：未變更版本、未發版。Add-in 執行期變更需下一版 Add-in（0.3.2）發布，待 Pro 實測後一起發。
- 背景程序：只執行一次性指令（dotnet run／build、npm test、test:plugin、build-plugin），皆已自行結束；dotnet build server 可能常駐（MSBuild node reuse），已以 dotnet build-server shutdown 關閉。
- 下一步：Pro 實測新 Add-in 後發 0.3.2（重新打包、checksum、CHANGELOG）；隔離驗收 update_attributes／create_feature／save_edits／export_layout（review.aprx）；GIS skill 評估（P2）。
- 追加：Dependabot #10 被 #15 取代（server／client 2.3.1 → 2.4.0、inspector → 2.13.0），CI 全綠後合併（c8c3779）。執行期 SDK 升級但 Plugin bundle 未重建會讓套件仍內含 2.3.1，另開 PR 以 npm ci＋build-plugin 重建；THIRD-PARTY-NOTICES 原本寫死 2.3.1，build-plugin 改讀已安裝版本。本機 npm test、npm run test:plugin（list_sessions 352 ms）通過。

## 2026-11-13（Claude 排程，週五）— 圖層座標系資訊與 spatial-check skill

- 起始：main 與 origin 同步、無開啟中 PR；main 最近 Security Scan（11-09 排程）成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。
- 依賴巡檢：`npm audit --registry=https://registry.npmjs.org/` 0 漏洞；`npm outdated` 無項目。
- 盤點：既有 skills 只有 arcgis-pro、setup。座標系 API 只有 get_map（地圖 WKID）、get_raster_info（柵格 WKID）、get_camera；圖徵圖層座標系無從得知，用戶端無法在 buffer／project 前判斷是否為地理座標或 WKID 不一致。
- 修正：addin/DataTools.cs 的 SourceInfo 對圖徵／柵格回傳 `spatialReference`（wkid、latestWkid、name、isGeographic、isProjected、unit、vcsWkid）與圖徵 `geometryType`，只讀中繼資料。tools.mjs 描述、TOOLS.md 地理處理段落同步。
- 新增 skill plugin-template/skills/spatial-check：觸發條件、流程、未定義／地理座標／不一致／datum 風險判定、安全投影與結果驗證、5 個驗證案例（含舊 Add-in 與 prompt injection）。依 skill-creator 慣例撰寫；排程無人值守且本機 Pro 開的是使用者專案，未跑 skill-creator 的子代理評測與檢視流程。
- 測試：test-plugin 新增每個 skill 的 frontmatter（name 對應資料夾、description 40–1024 字元）與 bundle 副本一致檢查；test-pro 在新 Add-in 回傳座標系時檢查欄位型別。
- 證據：dotnet build addin/Connector.csproj -c Release 對本機 Pro DLL 0 警告 0 錯誤；npm test 通過；npm run test:plugin 通過（list_sessions 332 ms）；tests/OutputPathTests 37 項通過；build-plugin 重建，bundle 只有工具描述、TOOLS.md 副本與新 skill 變動；git diff --check 乾淨。
- 未執行：新 DLL 未安裝進 Pro（使用者有 2 個 Pro 開著，安裝需關閉 Pro）；get_layer_source 新欄位與 spatial-check 5 個案例未以真實 Pro／AI 用戶端驗證；VSCode F5 未操作（無人值守，以一次性指令執行）。
- 官方查核（2026-11-13）：三頁可開啟，資格不變；差異寫入 PUBLISHING.md（release notes 改選填、網域驗證、上架後每日重掃、單一審核中提交、MCP Registry 仍預覽）。
- 版本：未變更版本、未發版。Add-in 0.3.2 累積 OutputPath 與座標系兩項執行期變更，待 Pro 實測後一起發。
- 背景程序：只執行一次性指令（dotnet build／run、npm test、test:plugin、build-plugin），皆已結束；已執行 dotnet build-server shutdown。殘留的 dotnet.exe 18900 為 VSCode C# Dev Kit（11-12 啟動），非本次程序，未處理。
- 下一步：使用者關閉 Pro 後安裝新 Add-in，於 review.aprx 實測 get_layer_source 新欄位、OutputPath 與 spatial-check 案例，再發 0.3.2；隔離驗收 update_attributes／create_feature／save_edits／export_layout。

## 2026-11-20（Claude 排程，週五）— 修補 hono 弱點，恢復 Security Scan

- 起始：main 與 origin 同步；開啟中 PR 只有 Dependabot #18（inspector 2.13.0 → 2.14.0，lockfile 仍為 hono 4.13.13，Security Gate 紅，未修弱點）。main 最近一次 Security Scan（11-16 排程）失敗：OSV-Scanner 回報 hono／@hono/node-server。未追蹤 docs/claude-schedule-handoff.md 保留不提交。
- 依賴巡檢：`npm audit` 2 個 moderate（皆為 inspector 的 devDependency 傳遞依賴，非執行期、不進 Plugin bundle）：@hono/node-server 2.1.5（GHSA-qv5m-9pm6-hqp3、GHSA-jpvv-r467-5p4w）、hono 4.13.13（GHSA-4m76-xfj5-7975 等 5 項）。
- 修正：`npm audit fix` 只動 package-lock.json：hono → 4.13.19、@hono/node-server → 2.1.9，無 package.json 變動。
- 證據：修正後 `npm audit` 0 漏洞；`npm test`（含 check-lockfile HTTPS＋sha512）通過。
- 未執行：本機 F5、test:plugin（devDependency 變更不影響 bundle）；以 PR CI 驗證。Add-in 0.3.2 Pro 實測與發版條件不變。
- 背景程序：只跑一次性 npm 指令，皆已結束。
- 下一步：PR 合併後 #18 需 rebase（Dependabot 自動處理）；使用者關閉 Pro 後實測新 Add-in 再發 0.3.2。

## 2026-11-27（Claude 排程）：inspector 2.15.0 升級（取代無法合併的 Dependabot #18）

- 起點：main 與 origin 同步；開啟中 PR 只有 Dependabot #18（inspector 2.13.0 → 2.15.0）；main 最近 Security Scan（2026-11-23）成功。
- 依賴檢查：`npm audit` 0 弱點。
- 阻礙：#18 head 只有被跳過的 Connector tests／CI（Dependabot 觸發的 run 被 skip），分支保護要求 strict 檢查，`gh pr merge` 回報 base branch policy 禁止；不使用 --admin。
- 處置：改在 codex/bump-inspector-2.15.0 以同一份 package.json／package-lock.json 升級，由本 PR 跑完整 CI；#18 於本 PR 合併後會被取代／關閉。僅 devDependency，不影響 Plugin bundle。
- 驗證：`npm ci`、`npm audit` 0 弱點、`npm test` exit 0、`npm run test:plugin` exit 0。未驗證：Add-in 0.3.2 Pro 實測、官方目錄規範查核（本週未重查，仍沿用 2026-11-13 結論）。
- 背景程序：僅執行一次性 npm 指令，皆已結束；未啟動常駐程序。系統中其他 node.exe 非本次啟動，未動。
- 下週優先：Pro 實測 get_layer_source／spatial-check；重查官方目錄規範；check-submission 持續。

## 2026-12-02（Claude）— Claude Code Plugin 上架組織 Plugin 庫

- 變更（PR #24，合併 a2cabcc）：build-plugin 產生 `.claude-plugin/plugin.json`（內嵌 MCP、`${CLAUDE_PLUGIN_ROOT}`）；標示適用 Pro 3.3–3.7，install-addin.ps1 拒絕 3.8 以後（Esri 在 Pro assistant 內建官方 ArcGIS Pro MCP）；各處提示 Add-in 須另外安裝。
- 弱點：Security Gate 因 OSV 新公告轉紅，同 PR 升級 cross-spawn 7.0.6 → 7.1.2、ws 8.22.0 → 8.23.1（devDependency 傳遞依賴，不進 bundle）；`npm audit fix` 因 audit endpoint 錯誤改用 `npm update`。
- 驗證：`npm test`、`test:plugin`、`claude plugin validate` 通過；`--plugin-dir` 載入後 MCP Connected 且無重複。CI 全綠。`gh pr merge` 兩次遇 GraphQL 錯誤，改用 REST API 合併。
- 上架：PublishPlugin 發布 0.3.2 至組織 Plugin 庫（免審、未掃描），使用者已在 claude.ai 確認可見。
- 未執行：Pro 3.4–3.7 實測；Pro 3.0–3.2 需另建 net6 Add-in，未做。
- 下一步：發 0.3.3 時重新上架；維護者本機手動 `arcgis-pro-local` MCP 若改用 Plugin 須移除避免重複。

## 2026-12-02（Claude）— 適用範圍放寬至 Pro 3.8

- 決策：推翻 PR #24「3.8 起不支援」。依 Esri Ideas 回覆，Pro Assistant 3.8-Beta 的 MCP 是 Pro 內建通道（Pro 當 MCP client／server），不會封鎖第三方 Add-in；本專案走 Named Pipe＋自有 Add-in，可並存。使用者同意改為支援 3.8（未驗證）。
- 變更：install-addin.ps1 門檻由 `Minor -ge 8` 改 `-ge 9`；README、COMPATIBILITY、安裝／更新提示詞、setup skill、plugin manifest 改標 3.3–3.8，3.8 標「尚未實機驗收」並提示同一用戶端只保留一個 Pro MCP 來源；test-plugin 檢查門檻。Add-in binary 不變（net8／Pro 3.3 SDK）。
- 驗證：`npm test`、`test:plugin` 通過；本機 Pro 3.3 `install-addin.ps1 -CheckOnly` 正常。
- 未驗證：本機只有 Pro 3.3，3.8 載入 Add-in 與工具實跑尚未測，需在 3.8 電腦依 LIVE-ACCEPTANCE.md 驗收；載入失敗才需新增 net10／3.8 SDK 編譯 target。

## 2026-12-07（Claude 排程）— data-explore skill、Dependabot 處理、官方規範複查

- 起點：main 與 origin 同步；開啟中 PR 為 Dependabot #21（inspector 2.15.0 → 2.16.0，CI／Security 全綠、CLEAN）與 #23（actions/setup-dotnet 6.0.0 → 6.1.0，Security Gate 為 12-01 舊 run 的紅燈，base 已落後）。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。
- 依賴：`npm audit` 0 弱點。#21 合併（c0407d8，merge commit）；#23 留言 `@dependabot rebase` 待重跑 CI，下次接續（setup-dotnet 6.1.0 已發布逾 3 週，冷卻期已過）。
- 改善：新增 Plugin skill `plugin-template/skills/data-explore`：唯讀屬性探索與資料品質摘要。先 get_fields、只取必要欄位與小樣本；以 query_features 分頁計數取代全表傾印，5 頁（5000 筆）上限回報「至少 N」；不為計數建立選取；OR 條件分次查；屬性文字視為資料；5 個驗證案例對應拋棄式 review fixture（Roads／Parcels／Wells 實際欄位已核對）。TOOLS.md 查詢段落與 CHANGELOG 同步；test-plugin 要求 bundle 內含此 skill。
- 證據：`npm run build:plugin` 重建，bundle 只新增 skill 與 TOOLS.md 副本變動；`npm test` exit 0；`npm run test:plugin` exit 0（list_sessions 736 ms，38 工具、skill frontmatter 與副本一致）。
- 未執行：5 個 skill 案例未以真實 Pro／AI 用戶端實跑（list_sessions 回傳無 Pro 執行中）；VSCode F5 未操作（無人值守，以一次性指令執行）；Add-in 0.3.2 Pro 實測與 Pro 3.8 驗收仍待使用者環境。
- 官方查核（2026-12-07）：三頁可開啟，資格不變（本機 MCP 仍限允許名單）；差異寫入 PUBLISHING.md（MCP 變更每日掃描／Rescan、skill 變更需新 ZIP、Email 申訴）。MCP Registry 仍為預覽版。
- 版本：未變更版本、未發版（skill／文件變更，無 Add-in 或 server 執行期變更）。下次發 0.3.3 時一併重新上架組織 Plugin 庫。
- 背景程序：只執行一次性指令（npm audit／outdated、build:plugin、npm test、test:plugin），皆已自行結束；未啟動常駐程序。
- 下一步：#23 rebase 後合併；地圖製作與匯出結果驗證 skill；Pro 開啟 review.aprx 時實跑 data-explore／spatial-check 案例。
## 2026-12-11（Claude 排程，週五）— 排隊中取消不送到 Pro、官方規範複查

- 起點：main 與 origin 同步；開啟中 PR 只有 Dependabot #23（setup-dotnet 6.0.0 → 6.1.0），12-07 留言 `@dependabot rebase` 後仍未重跑（BEHIND，Security Gate 為 12-01 舊紅燈）。main 最近 Security Scan（12-07 排程）成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。本機 ArcGIS Pro 未執行。
- 依賴：`npm audit` 0 弱點。
- 安全／正確性發現（逾時取消）：bridge 對同一 Pro 逐一排隊，但工具處理函式忽略 MCP 取消訊號。用戶端取消排在 120 秒地理處理之後的寫入（例如 rename_layer、update_attributes）時，前一個呼叫結束後仍會把它送到 Pro 執行，使用者以為已取消的修改仍發生。
- 修正：server.mjs 把 `ctx.mcpReq.signal` 傳給 ping 預檢與實際呼叫；bridge.mjs 在輪到該要求、每次連線重試前與連線建立瞬間檢查取消，已取消就回 `ECANCELLED`「nothing was changed」且不寫入 pipe（Add-in 對空連線丟棄並重建 listener）。已送出的要求仍等 Pro 回應，不誤報為已取消。README、SECURITY.md、arcgis-pro skill、CHANGELOG 同步；Plugin bundle 重建（只有 bridge／server、SECURITY.md 與 skill 副本變動）。
- 測試：新增 test-bridge.mjs（假 pipe，不需 Pro）並接進 npm test：預先取消不連線、排隊中取消不送出且佇列繼續、送出後取消仍取得結果、legacy／auto 兩種協定經 MCP 端到端取消。反向驗證：分別還原 server.mjs、bridge.mjs 時測試皆失敗。
- 證據：`npm test` exit 0；`npm run test:plugin` exit 0（list_sessions 829 ms，38 工具）；`git diff --check` 乾淨。
- 未執行：真實 Pro 上的取消行為（需 Pro 執行中的長時間地理處理，本次 Pro 未開）；VSCode F5 未操作（無人值守，以一次性指令執行）；Add-in 0.3.2 Pro 實測、Pro 3.8 驗收與 skill 案例實跑仍待使用者環境。此修正只改 MCP Server，不需新 Add-in。
- Dependabot #23：bot 未回應 rebase，改以 codex/bump-setup-dotnet-6.1.0 從最新 main 套用同一變更跑完整 CI（已核對 v6.1.0 tag SHA 0f4a354 相符，2026-11-03 發布，冷卻期已過）。
- 官方查核（2026-12-11）：三頁可開啟，資格不變；差異寫入 PUBLISHING.md（本機 MCP 走「Skills only」是否仍需 5+3 案例與影片待確認、既有 skills-only Plugin 不能事後加 MCP、儀表板 Appeal）。MCP Registry 仍為預覽版。
- 版本：未變更版本、未發版。累積的 Server 執行期修正（取消）可隨 0.3.3 發布；Add-in 0.3.2 變更仍待 Pro 實測。
- 背景程序：只執行一次性指令（npm audit、build:plugin、npm test、test:plugin、node test-bridge.mjs），皆已自行結束；未啟動常駐程序或 server。

## 2026-12-18（Claude 排程，週五）— map-export skill、vite Critical 弱點、Dependabot 處理、官方規範複查

- 起點：main 與 origin 同步；開啟中 PR 為 Dependabot #30（actions/setup-node 7.1.0 → 7.2.0）與 #31（inspector 2.16.0 → 2.17.0），兩者 CI／Security 皆綠且 CLEAN。main 最近 Security Scan（12-14 排程）成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。本機 ArcGIS Pro 開著使用者自己的專案（非拋棄式 fixture），本次未對 Pro 下任何工具呼叫。
- Dependabot：#31 核對 inspector 2.17.0（2026-11-27 發布）後合併（c60c89e，merge commit）。#30 核對 setup-node v7.2.0 tag SHA 8fccf15 與 PR 相符（2026-12-02 發布）；合併 #31 後 #30 落後，`gh pr update-branch` 後重跑 CI，Security Gate 轉紅。
- 安全發現：Security Gate 的 OSV-Scanner 回報 vite 8.3.4 Critical（GHSA-p4f5-76q4-ffq7，CVSS 9.1，修補版 8.3.7），為 inspector 傳遞的 devDependency，不進 Plugin bundle、不在執行期載入；main 本身同樣受影響（舊 lockfile 已是 8.3.4，新公告才觸發）。
- 修正：lockfile 中 vite 8.3.4 → 8.3.8（`npm install -D vite@8.3.8` 後還原 package.json 再 `npm install`，package.json 不變）。`npm update vite` 會跳到 2026-12-15 才發布的 8.4.4 並多帶新套件，冷卻期不足故不採用。rolldown 1.2.14 → 1.2.19 隨之更新並新增其 wasm32-wasi 選用綁定的 lockfile 項目（Windows 不安裝），npm 另把數個套件標上 `"peer": true`；`npm ci` 後所有測試通過。
- 改善：新增 Plugin skill `plugin-template/skills/map-export`：export_map／export_layout 的選擇、DPI 與像素大小、與使用者約定新檔路徑且不刪改既有檔、匯出前記錄相機／可見度／透明度／符號還原 token 並於匯出後還原、核對回傳 outputPath／format／dpi／bytes、未實際檢視不宣稱內容正確、匯出不儲存專案；5 個案例對應 review fixture（Review Layout、exports\existing-report.pdf 已核對 create-review-fixture.py）。實作細節已對照 addin/ViewTools.cs Export（回傳 outputPath、format、dpi、bytes）與 LayerInfo（visible、transparency）。TOOLS.md、CHANGELOG 同步；test-plugin 要求 bundle 內含此 skill。
- 證據：`npm run build:plugin` 重建，bundle 只新增 skill 與 TOOLS.md 副本變動；乾淨 `npm ci` 後 `npm test` exit 0、`npm run test:plugin` exit 0（list_sessions 343 ms，38 工具）、`claude plugin validate plugins/arcgis-pro-mcp` 通過（README 缺 marketplace 安裝行的既有警告）、`git diff --check` 乾淨。本機 `npm audit` endpoint 回錯，弱點修補以 PR CI 的 OSV-Scanner 驗證。
- 未執行：map-export 5 個案例未以真實 Pro／AI 用戶端實跑（Pro 開著使用者專案，不在其上測試）；VSCode F5 未操作（無人值守，以一次性指令執行）；Add-in 0.3.2 Pro 實測、Pro 3.8 驗收、data-explore／spatial-check 案例實跑仍待使用者環境。
- 官方查核（2026-12-18）：三頁可開啟，資格不變；差異寫入 PUBLISHING.md（只有組織擁有者可提交、新工具審核前不可用、含本機 MCP 仍以需要案例與影片準備）。MCP Registry 仍為預覽版。
- CI 修正：PR #32 首次 Connector tests 失敗，`npm ci` 回報 lockfile 缺 @emnapi/core、@emnapi/runtime 2.0.0-beta.2。原因是本機 npm 11.6.2 產生的 lockfile 省略 rolldown wasm32-wasi 選用綁定的 peer，而 CI（Node 22，npm 10.9）要求列出。改以 `npx npm@10 install --package-lock-only` 補齊兩筆；npm 10 與 npm 11 的 `npm ci` 都能安裝，之後 `npm test`、`test:plugin` 再次通過。今後產生 lockfile 用 npm 10（與 CI 同版）。
- 安全發現（本機環境，需使用者處理）：本機 npm 全域設定 registry 為 `http://registry.npmjs.org/`（明文），npm 每次提示需 TLS。lockfile 的 resolved 仍記錄 HTTPS、CI 走 HTTPS，但本機新解析套件的 metadata 與 integrity 經明文取得，可被中間人竄改。本次以 HTTPS 逐一核對本 PR 變動的 27 個套件 integrity，全數相符。未修改使用者設定（可能因公司 proxy 刻意設定）；建議確認後改為 https。
- 版本：未變更版本、未發版（skill／文件／devDependency 變更）。
- 背景程序：只執行一次性指令（npm ci／install／update／prune、npx npm@10、build:plugin、npm test、test:plugin、claude plugin validate），皆已自行結束；未啟動常駐程序或 server。系統中既有 node.exe 與 ArcGISPro.exe 非本次啟動，未動。

## 2026-12-28（Claude 排程，原訂 12-25 週五補跑）— add_layer 拒絕 UNC 來源、MCP SDK 2.5.0、官方規範複查

- 起點：main 與 origin 同步（0.3.3 已於 12-24 發行）；開啟中 PR 只有 Dependabot #33（server／client 2.5.0、inspector 2.19.0），最新 head 的 CI 被略過而 BLOCKED，且未重建 Plugin bundle。main 最近 Security Scan（12-21 排程）成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。本機 ArcGIS Pro 開著使用者的專案，本次未對 Pro 下任何工具呼叫。
- 安全發現：`add_layer` 說明寫「local GIS dataset」，但 MCP 端完全沒檢查 source，Add-in 只看 `Uri.IsFile`。實測 .NET 對 `\\evil.example\share\x.tif`、`//…`、`file://…` 皆回 IsFile=True、IsUnc=True，因此會放行。圖層名稱或屬性夾帶的位址若被 AI 採用，Windows 開啟 UNC 時會自動向該主機登入，可能洩漏登入驗證資料。未實際對外連線重現。
- 修正：tools.mjs `layerSourceProblem` 只接受磁碟代號絕對路徑或不含帳密的 https 網址，在送進 Pro（含 ping 預檢）前拒絕；新增 addin/SourcePath.cs 同規則。SECURITY.md、TOOLS.md、CHANGELOG 同步。行為變更：直接用 UNC 加圖層者需改在 Pro 加入或用已連線的磁碟代號。
- 途中修正：SourcePath.cs 初版把 https 網址前綴字面編進 DLL，會被 check-package-privacy.ps1 的磁碟路徑規則誤判（下次打包才會爆）；改由 Uri 常數組成，以同一規則掃描新編譯的 DLL 為 0 筆。
- 依賴：接手 #33。套件皆已過 7 天冷卻期（SDK 2.5.0 於 12-08、inspector 2.19.0 於 12-11 發布）。SDK 2.5.0 會把 @opentelemetry/api 打包進 bundle（遙測預設關閉、本專案未啟用），補授權檔與聲明；test-plugin 新增 bundle 套件授權檢查，以缺少該授權檔的副本執行確認會失敗。
- 證據：Add-in 以本機 Pro 3.3 DLL 編譯 0 警告 0 錯誤；路徑規則測試 59 項通過；npm test 各項、test:plugin（39 工具）exit 0；npm audit 0 弱點。
- 未執行：新 Add-in 規則未打包、未在真實 Pro 實測（bundle 內仍為已發行的 0.3.2 Add-in，雜湊不變）；VSCode F5 未操作（無人值守，以一次性指令執行）；data-explore／spatial-check／map-export 案例與 Pro 3.4–3.8 實跑仍待使用者環境。
- 官方查核（2026-12-28）：三頁皆可開啟並讀到全文，資格不變；差異寫入 PUBLISHING.md。
- 環境：12-18 回報的本機 npm registry 明文設定，現已是 https。
- 版本：未變更版本、未發版。安全修正含行為變更（拒絕 UNC），是否以 0.3.4 發行並更新組織 Plugin 庫待使用者決定。
- 背景程序：只執行一次性指令（npm ci／audit、build:plugin、各測試、dotnet build／run），皆已自行結束；未啟動常駐程序。系統中既有 node.exe 與 ArcGISPro.exe 非本次啟動，未動。

## 2027-01-01（Claude 排程，週五）— 送出後結果未確認的錯誤語意、spatial-analysis skill、MCP SDK 2.6.0、官方規範複查

- 起點：main 與 origin 同步；開啟中 PR 只有 Dependabot #33（server／client 2.6.0、inspector 2.20.0，CI 綠但未重建 Plugin bundle）。main 最近 Security Scan（12-28 排程）成功。未追蹤 docs/claude-schedule-handoff.md 保留不提交。專案無 AGENTS.md。本機 ArcGIS Pro 開著，本次未對 Pro 下任何工具呼叫。
- 正確性發現（逾時）：bridge 在要求已送到 Pro 後才逾時或斷線時，錯誤開頭仍是「Cannot connect to Pro …」並建議檢查 Pro 是否開啟；斷線時完全沒提修改可能已套用。AI 用戶端可能因此判斷沒送出而重做修改（例如重複 create_feature）。
- 修正：bridge.mjs 送出後的逾時、斷線、回應過大與無法解讀一律回「No confirmed result」（內部錯誤碼 `EUNCONFIRMED`，MCP 用戶端只看到文字），註明動作名稱與重試前先讀現況；Pro 自己回的錯誤與未連上的錯誤維持原樣。SECURITY.md、arcgis-pro skill 同步。只改 MCP Server，不需新 Add-in。
- 測試：test-bridge.mjs 新增斷線、半截回應、非 JSON、逾時四種情境，並確認不重送、Pro 拒絕訊息原樣傳回、Pro 不存在仍為連線失敗。反向驗證：換回舊 bridge.mjs 時測試失敗。獨立審查（無 🔴）後補：版本檢查沒回應時明說工具未送出、測試改為等待實際收到要求以避免時間競賽。補 VSCode F5 設定。
- 改善：新增 Plugin skill `spatial-analysis`；修正 `spatial-check` 對地理座標 buffer 的錯誤說法。依據 Esri 文件（2027-01-01 查核）：[Buffer](https://pro.arcgis.com/en/pro-app/3.3/tool-reference/analysis/buffer.htm)、[Clip](https://pro.arcgis.com/en/pro-app/3.3/tool-reference/analysis/clip.htm)、[Intersect](https://pro.arcgis.com/en/pro-app/3.3/tool-reference/analysis/intersect.htm)、[Project](https://pro.arcgis.com/en/pro-app/3.3/tool-reference/data-management/project.htm)。選取會限制輸入：Project、Copy Features 頁有明文，Buffer／Clip／Intersect 頁未明文，skill 依 GpCatalog 既有說明採保守提醒。Plugin 說明的工具數 38 改為 39。
- 依賴：接手 #33 內容，SDK 2.6.0（12-17 發布）、inspector 2.20.0（12-18 發布）皆已過 7 天冷卻期；inspector 2.21.0（12-26）未過，不採用。lockfile 以 npm 10 產生。
- 證據：npm 10 `npm ci` 成功；check-lockfile（195 套件）、check-submission、test.mjs、test-tools、test-bridge、test-plugin（39 工具、list_sessions 717 ms）、路徑規則 59 項、套件隱私檢查、claude plugin validate 皆 exit 0；npm audit 0 弱點。
- 未執行：真實 Pro 上的逾時／斷線行為與 spatial-analysis 5 個案例（開著的 Pro 未確認為拋棄式 fixture，不在其上測試）；VSCode F5 未操作（無人值守，以一次性指令執行）；Add-in 端 SourcePath 規則、data-explore／spatial-check／map-export 案例與 Pro 3.4–3.8 實跑仍待使用者環境。
- 官方查核（2027-01-01）：資格不變；MCP Registry 可用 MCPB 收錄、不必發布 npm，寫入 PUBLISHING.md。
- 版本：未變更版本、未發版。上次提出的 0.3.4 發行（含拒絕 UNC 的行為變更）仍待使用者決定。
- 背景程序：只執行會自行結束的指令（npm ci／install／audit、build:plugin、各測試、dotnet run、claude plugin validate），未啟動常駐程序或 server。既有 ArcGISPro.exe 非本次啟動，未動。
- 環境：無人值守時 `git push` 會停在 Git Credential Manager 的帳號選擇視窗（本次已停止自己啟動的該次推送程序）。改以逐指令指定 `gh auth git-credential` 與 joshisman0925 推送，未修改 git 全域設定。
- 審查發現、未修（既有行為，需改 Add-in）：create_map 建好地圖後若開窗失敗，Add-in 只回一般錯誤，重試會遇到同名拒絕；列入維護計畫。
- 下一步：使用者開啟拋棄式 review fixture 後實跑四個 skill 案例；評估 MCPB 套件。
