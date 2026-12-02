# ArcGIS Pro MCP Plugin

Windows desktop-only plugin with 38 GIS tools. Requires licensed ArcGIS Pro 3.3–3.8 and Node.js 20+. Pro 3.3 is tested; 3.4–3.8 are forward-compatibility candidates. Pro 3.8 also ships Esri's own ArcGIS Pro MCP (Pro assistant); keep only one Pro MCP source per AI client. Dependencies are bundled; no npm install is required.

The Pro Add-in is installed separately: installing the plugin does not install it. After installing the plugin, ask the AI to "install the ArcGIS Pro Add-in" (setup skill).

Read SECURITY.md before use: results may reach the AI provider; the local pipe trusts the same Windows account. Confirmation parameters are not human authorization.

Run the setup skill to check the Pro version and install the included Add-in while Pro is closed. Normally open Pro, then use list_sessions, ping and get_map. For existing installations, follow UPDATE-PROMPT.md. Installation and upgrade share scripts/install-addin.ps1; use -CheckOnly first. See INSTALL-PROMPT.md, COMPATIBILITY.md and TOOLS.md.

Public repository distribution is separate from OpenAI public-directory approval. This plugin is not an Esri product.

## Privacy Policy

See PRIVACY.md. Tool results go to the requesting AI client and may be processed by its model provider. No maintainer telemetry or hosted backend is used.
