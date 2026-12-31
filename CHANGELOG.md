# Changelog

## Unreleased

- 安全：`add_layer` 拒絕 UNC（`\\server\share`）、裝置前綴與 `file:` 來源，只接受磁碟代號路徑或不含帳密的 `https://` 網址。先前說明寫「local」但沒有檢查，不受信任文字夾帶的 UNC 位址可能讓 Windows 自動向外部主機登入。**行為變更**：原本直接用 UNC 加圖層的使用者，請改在 Pro 加入或使用已連線的磁碟代號。MCP Server 端隨下一版 Plugin 生效；Add-in 端同規則（`addin/SourcePath.cs`）需下一版 Add-in。
- 修正錯誤語意：要求送到 Pro 之後才逾時、斷線或收到無法解讀的回應時，不再回報「Cannot connect to Pro」，改回「No confirmed result」並說明修改可能已完成或仍在執行、重試前先讀取現況；若只是版本檢查（ping）沒有回應，則明說該工具尚未送出、沒有任何修改。先前的說法可能讓 AI 誤判為沒送出而重做修改。已送出的要求仍不會自動重送。
- 新增 Plugin skill `spatial-analysis`：buffer／clip／intersect／project／copy_features 的輸入選取檢查、新輸出路徑約定、逾時處理與結果核對（筆數、座標系、欄位、過期的面積／長度欄位），含 5 個驗證案例。
- 修正 `spatial-check` skill：地理座標圖層以公尺做 buffer 時，Pro 會產生測地線緩衝區，不是以度計算（依 Esri Buffer 文件）；仍建議量測或套疊前先投影。
- 修正 Plugin 說明的工具數（38 → 39）；補 test-bridge 的 VSCode F5 設定。
- 依賴：@modelcontextprotocol/server、client 2.5.0 → 2.6.0，inspector 2.19.0 → 2.20.0（取代 Dependabot PR #33 目前內容），並重建 Plugin bundle。
- 依賴：@modelcontextprotocol/server、client 2.4.0 → 2.5.0，inspector 2.17.0 → 2.19.0（取代 Dependabot PR #33），並重建 Plugin bundle。SDK 2.5.0 會一併打包 @opentelemetry/api（遙測預設關閉，本專案未啟用），已補授權檔與 THIRD-PARTY-NOTICES；test-plugin 新增檢查：bundle 內每個 npm 套件都要有授權檔。

## 0.3.3（2026-12-24）

- 版本：Plugin 與 MCP Server 0.3.3、Pro Add-in 0.3.2。Add-in 0.3.2 同時帶上本節以下標註「需下一版 Add-in」的修正（get_layer_source 坐標系、Add-in 端 outputPath 檢查）。
- 修補開發相依弱點：hono 4.13.19 → 4.13.26（GHSA-fchq-xxfc-3c5m，Low，經 @modelcontextprotocol/inspector 傳遞的 devDependency），只影響 package-lock.json，不影響 Plugin bundle；選已含修補且發布較久的 4.13.26，不跟到 4.13.28。
- Add-in OutputPath.cs 磁碟根目錄規則改寫成 `[/\x5C]`：原本字面上的雙反斜線會編進 DLL，被 check-package-privacy.ps1 誤判為 UNC 路徑而擋下打包；規則語意不變，OutputPathTests 37 項通過。
- Pro 停在開始頁（沒有開專案）時，除 ping 外的工具改回「No ArcGIS Pro project is open」，不再回 null reference。
- 真實 Pro 3.3 驗證 create_map（2D、WKID 3826、同名與無效 WKID 拒絕），記於 LIVE-ACCEPTANCE.md。
- 修正 build-plugin 把 native/checksums.json 的 Add-in 版本寫死為 0.3.1：改由 addin/Config.daml 讀取，否則 install-addin.ps1 會因 DAML 與 checksums 版本不符拒絕安裝新 Add-in；test-plugin 新增兩者一致的檢查。
- 新增工具 `create_map`：在目前專案新增空白 2D 地圖、local scene 或 global scene，可指定 WKID 與是否加預設底圖，同名地圖會拒絕，建立後開新視窗並等到成為作用中地圖；不儲存專案。Add-in 升為 0.3.2（`activate_map` 與 `create_map` 共用開窗等待邏輯）；舊 Add-in 呼叫時，Server 的升級提示改為列出該工具需要的 Add-in 版本。工具總數 38 → 39。
- 修補開發相依弱點：vite 8.3.4 → 8.3.8（GHSA-p4f5-76q4-ffq7，Critical，經 @modelcontextprotocol/inspector 傳遞的 devDependency），只影響 package-lock.json，不影響 Plugin bundle。刻意選 8.3.8（2026-11-11 發布、已含修補），不跟到 2026-12-15 才發布的 8.4.4。
- 新增 Plugin skill `map-export`：地圖／版面匯出 PNG、PDF 的準備與結果驗證流程（export_map 與 export_layout 的選擇、DPI 與像素大小建議、與使用者約定新檔路徑且不刪改既有檔、匯出前記錄相機／可見度／透明度／符號還原 token 並於匯出後還原、核對回傳路徑／格式／DPI／bytes、未實際檢視就不宣稱內容正確、匯出不儲存專案），含 5 個以拋棄式 review fixture 為準的驗證案例。test-plugin 要求 bundle 內含此 skill。
- 修正取消語意：用戶端取消仍在排隊（例如排在地理處理之後）的工具呼叫時，bridge 不再於前一個呼叫結束後把它送到 Pro；連線重試與連線建立瞬間也會檢查取消。已送出的呼叫仍等 Pro 回應，不誤報為已取消。新增 test-bridge.mjs（假 pipe、不需 Pro）驗證預先取消不連線、排隊中取消不送出且佇列繼續運作、送出後取消仍取得結果，以及 legacy／auto 兩種協定經 MCP 取消的端到端行為；README、SECURITY.md 與 arcgis-pro skill 同步說明。
- 新增 Plugin skill `data-explore`：以唯讀工具做屬性探索與資料品質摘要（先 get_fields、小樣本、以分頁計數取代全表傾印、5 頁上限回報「至少 N」、不為計數建立選取、屬性文字視為資料），含 5 個驗證案例。test-plugin 要求 bundle 內含此 skill。
- 適用範圍放寬為 ArcGIS Pro 3.3–3.8：install-addin.ps1 允許 3.8、改為拒絕 3.9 以後；3.8 與 Esri 在 Pro assistant 內建的官方 ArcGIS Pro MCP 是不同通道、可並存，文件提醒同一個 AI 用戶端只保留一個來源。沿用 3.3 編譯的同一個 Add-in binary，3.4–3.8 仍為未實測的相容候選。test-plugin 新增安裝門檻檢查。
- 已上架 CECI Claude 組織 Plugin 庫（0.3.2）；README 補安裝連結與指令，PUBLISHING.md 新增 Claude 組織 Plugin 庫上架與更新流程。
- Plugin 支援 Claude Code：build-plugin 產生 `.claude-plugin/plugin.json`，MCP 設定內嵌並改用 `${CLAUDE_PLUGIN_ROOT}`，可上架至組織 Plugin 庫；test-plugin 檢查 Claude manifest 版本、路徑與 server 啟動。
- 標示適用範圍為 ArcGIS Pro 3.3–3.7：Pro 3.8 起 Esri 在 Pro assistant 內建官方 ArcGIS Pro MCP；install-addin.ps1 拒絕 3.8 以後版本，setup skill、README、COMPATIBILITY 與安裝／更新提示詞同步說明。
- 修補開發相依弱點：cross-spawn 7.0.6 → 7.1.2（GHSA-ghv9-86vm-4v8m）、ws 8.22.0 → 8.23.1（GHSA-37g9-w4hg-h9qr），只影響 package-lock.json，不影響 Plugin bundle。
- 各處明確提示 Pro Add-in 須另外安裝（Plugin 安裝不含 Add-in，需經 setup skill 或 install-addin.ps1）。
- `get_layer_source` 對圖徵與柵格圖層新增 `spatialReference`（wkid、latestWkid、name、isGeographic、isProjected、unit、vcsWkid）與圖徵 `geometryType`，讓用戶端在 buffer／clip／intersect／project 前辨識未定義、地理座標或不一致的座標系。只讀中繼資料，需下一版 Add-in（0.3.2）才生效；舊 Add-in 不回傳此欄位。
- 新增 Plugin skill `spatial-check`：空間分析前的座標系與單位檢查流程（未定義／地理座標／WKID 不一致／datum 風險判定、安全投影與結果驗證、5 個驗證案例）。test-plugin 新增每個 skill 的 frontmatter（name 對應資料夾、description 長度）與 bundle 副本一致性檢查。

- 依 Dependabot 升級的 @modelcontextprotocol/server 2.4.0 重建 Plugin bundle（否則套件仍內含 2.3.1）；build-plugin 改由已安裝套件讀取 THIRD-PARTY-NOTICES 的 MCP SDK／Zod 版本，避免依賴升級後聲明過期。

- Add-in 寫出新檔前（export_map／export_layout／run_geoprocessing）以新 `addin/OutputPath.cs` 重複 MCP 端的 outputPath 規則，並拒絕對應網路磁碟機與不存在的磁碟，避免同帳號程式直接呼叫 Named Pipe 繞過；新增 `tests/OutputPathTests`（31 路徑＋6 磁碟類型案例），CI Connector job 不需 ArcGIS Pro 即可執行。需下一版 Add-in 才生效，0.3.1 未包含。

- 在拋棄式 review.aprx 上以真實 ArcGIS Pro 3.3／Add-in 0.3.1 實跑審核用 5 正／3 負案例，8/8 符合預期，結果記於 docs/submission/README.md。
- 新增 scripts/create-review-fixture.py：以 ArcPy 產生審核用拋棄式合成專案（review.aprx、Roads／Parcels／Wells、scratch.gdb、既有 PDF），只寫入指定資料夾，非本腳本建立的資料夾一律拒絕。
- 新增 docs/submission：OpenAI 官方審核用 5 個正向／3 個負向測試案例（官方欄位格式）與 release notes 草稿；scripts/check-submission.mjs 接進 npm test，檢查案例數量、必填欄位、只引用已註冊工具、不含審核憑證，以及 manifest 欄位上限、HTTPS 網址、圖示路徑與無 hooks。
- Plugin shortDescription 由 52 字元縮為「ArcGIS Pro maps and GIS tools」，符合官方 30 字元上限；已重建 Plugin。
- 新增 scripts/check-lockfile.mjs，npm test 先檢查 package-lock.json 每個套件都來自 HTTPS npm registry 並附 sha512 integrity；test-tools 新增 HTTP、git、偽造網域、缺 integrity 等拒絕案例；SECURITY.md 補供應鏈說明。
- 同步 TOOLS.md、LIVE-ACCEPTANCE.md 的真實 Pro 驗收狀態為 0.3.1（2026-10-16 唯讀與 28 個可還原工具通過；資料編輯、儲存與 export_layout 尚待驗收）；PUBLISHING.md 新增三管道提交資格查核表。
- 加強 export_map／export_layout／run_geoprocessing 的 outputPath 檢查：拒絕替代資料流（`:`）、保留裝置名稱（CON、NUL、COM1…）、結尾句點／空白、`.`／空片段及 Windows 保留字元，避免繞過「只寫新檔」規則；test-tools 新增對應拒絕與允許案例，SECURITY.md 補說明與限制。

- 修正 list_sessions 在 MCP 用戶端環境變數白名單下每次需 20–30 秒、可能逾時的問題：探測改用 .NET Process API，不再載入 Get-Process／ConvertTo-Json 所屬模組；視窗標題以 UTF-8 Base64 傳回，不受主控台字碼頁影響；逾時或失敗改回傳可行動的錯誤訊息。
- 修正工具 openWorldHint：除 list_sessions、ping、list_geoprocessing_tools 外標示可能接觸外部資料（Pro 專案可含遠端服務）；SECURITY.md 補宣告語意。
- 重建 Plugin bundle；isolated plugin 測試新增 bundle 宣告與政策文件副本一致性檢查，避免原始碼修正未進入套件。

## 0.3.1

- 加入可攜 Codex Plugin、自訂市集、跨 AI 安裝提示詞、MIT 授權與隱私說明。
- MCP 執行依賴預先打包，附 Pro Add-in 與 SHA256；安裝腳本檢查版本、備份舊套件並要求 Pro 關閉。
- 修正新開地圖 pane 尚未初始化時 activate_map 發生 null reference 的問題。
- 加入獨立 Plugin bundle 測試及真實 Pro 可還原操作驗收。
- 保留共用 MCP，依 SDK 相容性規劃原生 Add-in；目前實測 Pro 3.3。

## 0.3.0

- 從 7 個工具擴充為 38 個，加入屬性、資料來源、選取、縮放、符號快照、圖層組織、地圖切換、柵格、相機／高程、版面、匯出、白名單地理處理、資料編輯與儲存。
- MCP Server 與 Pro Add-in 都升為 0.3.0；新工具執行前檢查 Add-in actions，舊版回傳明確升級提示。
- 新增 schema 的跨參數驗證、工具 title、依行為設定的 read/write、destructive 與 idempotent hints。
- 匯出及地理處理拒絕既有輸出；編輯使用 EditOperation、明確 Object ID、修改前比對及前後值回傳。
- 地理處理 timeout 上限 120 秒；用戶端建議設為 180 秒。
- 新增 38 工具分派與 27 種無效輸入測試；新 SDK 行為仍需安裝新版 Add-in 後進行 Pro 實測。

## 0.2.0

- 改用官方 MCP SDK 2.3.1，加入官方 Client 與 Inspector 驗證。
- 提供最初七個工具；Pro Add-in 版本為 0.1.0。
