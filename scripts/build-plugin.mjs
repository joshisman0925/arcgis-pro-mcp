import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = path.join(root, 'plugins', 'arcgis-pro-mcp');
await mkdir(target, { recursive: true });
await cp(path.join(root, 'plugin-template'), target, { recursive: true });
await mkdir(path.join(target, 'server'), { recursive: true });
await mkdir(path.join(target, 'native'), { recursive: true });
await build({
  entryPoints: [path.join(root, 'server.mjs')], outfile: path.join(target, 'server/server.bundle.mjs'),
  platform: 'node', target: 'node20', format: 'esm', bundle: true, legalComments: 'external',
  banner: { js: "import { createRequire as __bundleCreateRequire } from 'node:module'; const require = __bundleCreateRequire(import.meta.url);" },
});
const addin = await readFile(path.join(root, 'LocalProConnector.esriAddinX'));
// checksums.json must carry the bundled Add-in version (install-addin.ps1 compares it with the DAML inside the package).
const addinVersion = (await readFile(path.join(root, 'addin/Config.daml'), 'utf8')).match(/<AddInInfo[^>]*\sversion="([0-9.]+)"/)[1];
await writeFile(path.join(target, 'native/LocalProConnector.esriAddinX'), addin);
await writeFile(path.join(target, 'native/checksums.json'), JSON.stringify({ version: addinVersion, proBaseline: '3.3', sha256: createHash('sha256').update(addin).digest('hex').toUpperCase() }, null, 2) + '\n');
const portable = JSON.parse(await readFile(path.join(target, 'plugin.json'), 'utf8'));
const legacy = { name: portable.name, version: portable.version, description: portable.description, author: portable.author,
  homepage: portable.homepage, repository: portable.repository, license: portable.license,
  skills: './skills/', mcpServers: './.mcp.json', requires_local_executor: true, interface: portable.extensions['com.openai'].interface,
  extensions: { 'com.openai': { onboardingSkill: './skills/setup/SKILL.md' } } };
await mkdir(path.join(target, '.codex-plugin'), { recursive: true });
await writeFile(path.join(target, '.codex-plugin/plugin.json'), JSON.stringify(legacy, null, 2) + '\n');
const mcp = JSON.parse(await readFile(path.join(target, 'mcp.json'), 'utf8'));
await writeFile(path.join(target, '.mcp.json'), JSON.stringify({ mcpServers: mcp.mcpServers }, null, 2) + '\n');
// Claude Code reads .claude-plugin/plugin.json and expands ${CLAUDE_PLUGIN_ROOT}, not the portable ${PLUGIN_ROOT}.
// The MCP entry is inline so Claude does not depend on the Codex-oriented .mcp.json variable.
const claudeMcp = JSON.parse(JSON.stringify(mcp.mcpServers).replaceAll('${PLUGIN_ROOT}', '${CLAUDE_PLUGIN_ROOT}'));
const claude = { name: portable.name, version: portable.version,
  description: '以 39 個本機 MCP 工具讀取與操作 ArcGIS Pro 地圖、圖層、屬性與地理處理。適用 ArcGIS Pro 3.3–3.8（3.3 實測；3.4–3.8 為相容候選）。Pro Add-in 須另外安裝：裝好 plugin 後對 Claude 說「安裝 ArcGIS Pro Add-in」。需 Windows 與 Node.js 20+。',
  author: portable.author, homepage: portable.homepage, repository: portable.repository, license: portable.license,
  keywords: portable.keywords, mcpServers: claudeMcp };
await mkdir(path.join(target, '.claude-plugin'), { recursive: true });
await writeFile(path.join(target, '.claude-plugin/plugin.json'), JSON.stringify(claude, null, 2) + '\n');
for (const file of ['LICENSE', 'PRIVACY.md', 'SECURITY.md', 'TOOLS.md', 'COMPATIBILITY.md', 'INSTALL-PROMPT.md', 'UPDATE-PROMPT.md']) await cp(path.join(root, file), path.join(target, file));
await mkdir(path.join(target, 'licenses'), { recursive: true });
for (const [pkg, name] of [['@modelcontextprotocol/core', 'mcp-core'], ['@modelcontextprotocol/server', 'mcp-server'], ['zod', 'zod'], ['@opentelemetry/api', 'opentelemetry-api']]) {
  await cp(path.join(root, 'node_modules', pkg, 'LICENSE'), path.join(target, 'licenses', name + '-LICENSE.txt'));
}
// Read bundled versions from the installed packages so a dependency bump cannot leave stale notices.
const installedVersion = async pkg => JSON.parse(await readFile(path.join(root, 'node_modules', pkg, 'package.json'), 'utf8')).version;
const [mcpVersion, zodVersion, otelVersion] = [await installedVersion('@modelcontextprotocol/server'), await installedVersion('zod'), await installedVersion('@opentelemetry/api')];
await writeFile(path.join(target, 'THIRD-PARTY-NOTICES.md'), '# Third-party software\n\nBundled MCP SDK ' + mcpVersion + ': Apache-2.0 (licenses/mcp-core-LICENSE.txt and licenses/mcp-server-LICENSE.txt). Zod ' + zodVersion + ': MIT (licenses/zod-LICENSE.txt). OpenTelemetry API ' + otelVersion + ': Apache-2.0 (licenses/opentelemetry-api-LICENSE.txt); an MCP SDK dependency, telemetry is not enabled by this plugin.\n\nThe MCP SDK contains content-type, Copyright(c) 2015 Douglas Christopher Wilson, MIT licensed. The MIT permission and warranty terms in licenses/zod-LICENSE.txt also apply to that component, with its own copyright attribution above. See server/server.bundle.mjs.LEGAL.txt for preserved bundled notices.\n\nThe native Add-in contains this project code only; ArcGIS Pro and Esri SDK assemblies are not redistributed.\n');
await writeFile(path.join(target, 'README.md'), '# ArcGIS Pro MCP Plugin\n\nWindows desktop-only plugin with 39 GIS tools. Requires licensed ArcGIS Pro 3.3–3.8 and Node.js 20+. Pro 3.3 is tested; 3.4–3.8 are forward-compatibility candidates. Pro 3.8 also ships Esri\'s own ArcGIS Pro MCP (Pro assistant); keep only one Pro MCP source per AI client. Dependencies are bundled; no npm install is required.\n\nThe Pro Add-in is installed separately: installing the plugin does not install it. After installing the plugin, ask the AI to "install the ArcGIS Pro Add-in" (setup skill).\n\nRead SECURITY.md before use: results may reach the AI provider; the local pipe trusts the same Windows account. Confirmation parameters are not human authorization.\n\nRun the setup skill to check the Pro version and install the included Add-in while Pro is closed. Normally open Pro, then use list_sessions, ping and get_map. For existing installations, follow UPDATE-PROMPT.md. Installation and upgrade share scripts/install-addin.ps1; use -CheckOnly first. See INSTALL-PROMPT.md, COMPATIBILITY.md and TOOLS.md.\n\nPublic repository distribution is separate from OpenAI public-directory approval. This plugin is not an Esri product.\n\n## Privacy Policy\n\nSee PRIVACY.md. Tool results go to the requesting AI client and may be processed by its model provider. No maintainer telemetry or hosted backend is used.\n');
console.log(`Built ${target}`);
