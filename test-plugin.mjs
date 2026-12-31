import assert from 'node:assert/strict';
import { readFile, cp, mkdtemp, access, readdir } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
const root = fileURLToPath(new URL('.', import.meta.url));
const source = process.env.PLUGIN_TEST_ROOT || path.join(root, 'plugins/arcgis-pro-mcp');
const isolated = await mkdtemp(path.join(tmpdir(), 'arcgis-plugin-isolated-'));
await cp(source, isolated, { recursive: true });
const json = async p => JSON.parse(await readFile(path.join(isolated, p), 'utf8'));
const manifest = await json('plugin.json');
assert.equal(manifest.version, '0.3.3');
assert.equal(manifest.license, 'MIT');
assert.equal(manifest.extensions['com.openai'].requires_local_executor, true);
const legacy = await json('.codex-plugin/plugin.json');
assert.equal(legacy.version, manifest.version);
const config = await json('mcp.json');
assert.deepEqual((await json('.mcp.json')).mcpServers, config.mcpServers);
// Claude Code manifest: same version, inline MCP entry that only uses Claude's root variable.
const claude = await json('.claude-plugin/plugin.json');
assert.equal(claude.name, manifest.name);
assert.equal(claude.version, manifest.version);
const claudeServer = claude.mcpServers.arcgis_pro_local;
assert.equal(claudeServer.command, 'node');
assert.ok(!JSON.stringify(claudeServer).includes('${PLUGIN_ROOT}'), 'Claude manifest must use ${CLAUDE_PLUGIN_ROOT}');
const claudeArgs = claudeServer.args.map(a => a.replaceAll('${CLAUDE_PLUGIN_ROOT}', isolated));
assert.ok(claudeArgs.every(a => path.resolve(a).startsWith(isolated + path.sep)));
assert.match(claude.description, /3\.3–3\.8/);
// Installer gate: accepts 3.3–3.8, refuses 3.9+ until a compatibility review.
const installer = await readFile(path.join(isolated, 'scripts', 'install-addin.ps1'), 'utf8');
assert.match(installer, /\$proVersion\.Minor -ge 9\)/);
assert.doesNotMatch(installer, /\$proVersion\.Minor -ge 8\)/);
assert.match(claude.description, /Add-in/);
// Each bundled skill needs frontmatter whose name matches its folder and a description hosts can match on.
for (const skill of await readdir(path.join(isolated, 'skills'))) {
  const text = await readFile(path.join(isolated, 'skills', skill, 'SKILL.md'), 'utf8');
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
  assert.equal(/^name: (.+)$/m.exec(front)?.[1]?.trim(), skill, `skills/${skill} name must match folder`);
  const description = /^description: (.+)$/m.exec(front)?.[1]?.trim() ?? '';
  assert.ok(description.length >= 40 && description.length <= 1024, `skills/${skill} description length ${description.length}`);
}
for (const f of ['skills/setup/SKILL.md', 'skills/spatial-check/SKILL.md', 'skills/data-explore/SKILL.md', 'skills/map-export/SKILL.md', 'skills/spatial-analysis/SKILL.md', 'scripts/install-addin.ps1', 'INSTALL-PROMPT.md', 'UPDATE-PROMPT.md', 'LICENSE', 'PRIVACY.md', 'SECURITY.md']) await access(path.join(isolated, f));
// A dependency upgrade can pull new packages into the bundle; each one must ship its license.
const bundled = new Set([...(await readFile(path.join(isolated, 'server/server.bundle.mjs'), 'utf8')).matchAll(/^\/\/ node_modules\/((?:@[^/\s]+\/)?[^/\s]+)\//gm)].map(m => m[1]));
const licenseFiles = { '@modelcontextprotocol/core': 'mcp-core', '@modelcontextprotocol/server': 'mcp-server', zod: 'zod', '@opentelemetry/api': 'opentelemetry-api' };
const notices = await readFile(path.join(isolated, 'THIRD-PARTY-NOTICES.md'), 'utf8');
assert.ok(bundled.size > 0, 'No bundled package markers found');
for (const name of bundled) {
  const file = licenseFiles[name] && `licenses/${licenseFiles[name]}-LICENSE.txt`;
  assert.ok(file, `Bundled package ${name} has no license entry; add it to build-plugin.mjs and here`);
  await access(path.join(isolated, file));
  assert.ok(notices.includes(file), `THIRD-PARTY-NOTICES.md does not mention ${file}`);
}
if (!process.env.PLUGIN_TEST_ROOT) {
  // Policy documents users read in the plugin must match the reviewed repository copies.
  for (const f of ['LICENSE', 'PRIVACY.md', 'SECURITY.md', 'TOOLS.md', 'COMPATIBILITY.md', 'INSTALL-PROMPT.md', 'UPDATE-PROMPT.md']) {
    assert.equal(await readFile(path.join(isolated, f), 'utf8'), await readFile(path.join(root, f), 'utf8'), `${f} bundle copy is stale; rebuild the plugin`);
  }
  // Every template skill must be bundled unchanged.
  for (const skill of await readdir(path.join(root, 'plugin-template', 'skills'))) {
    const f = path.join('skills', skill, 'SKILL.md');
    assert.equal(await readFile(path.join(isolated, f), 'utf8'), await readFile(path.join(root, 'plugin-template', f), 'utf8'), `${f} bundle copy is stale; rebuild the plugin`);
  }
}
const checksums = await json('native/checksums.json');
const native = await readFile(path.join(isolated, 'native/LocalProConnector.esriAddinX'));
assert.equal(createHash('sha256').update(native).digest('hex').toUpperCase(), checksums.sha256);
const daml = await readFile(new URL('./addin/Config.daml', import.meta.url), 'utf8');
assert.equal(checksums.version, daml.match(/<AddInInfo[^>]*\sversion="([0-9.]+)"/)[1], 'checksums.json version must match the bundled Add-in');
const server = config.mcpServers.arcgis_pro_local;
assert.equal(server.type, 'stdio');
assert.equal(server.command, 'node');
const args = server.args.map(a => a.replaceAll('${PLUGIN_ROOT}', isolated));
assert.ok(args.every(a => path.resolve(a).startsWith(isolated + path.sep)));
const c = new Client({ name: 'isolated-plugin-validation', version: '1.0.0' });
try {
  // Step timings make slow hosted-runner phases visible without changing assertions.
  let mark = Date.now(); const lap = step => { const now = Date.now(); console.log(`timing ${step}: ${now - mark} ms`); mark = now; };
  await c.connect(new StdioClientTransport({ command: process.execPath, args, cwd: isolated, stderr: 'inherit' }));
  lap('connect');
  assert.equal(c.getServerVersion().version, '0.3.3');
  const { tools } = await c.listTools(); assert.equal(tools.length, 39);
  lap('listTools');
  assert.ok(tools.every(t => typeof t.title === 'string' && t.title.length));
  // A stale bundle would ship old trust-boundary hints even when server.mjs is fixed.
  const closedWorld = ['list_sessions', 'ping', 'list_geoprocessing_tools'];
  for (const t of tools) assert.equal(t.annotations?.openWorldHint, !closedWorld.includes(t.name), `${t.name} bundled trust boundary`);
  const sessions = await c.callTool({ name: 'list_sessions', arguments: {} });
  // StdioClientTransport passes the same minimal env as real MCP clients; this guards the PSModulePath fix.
  const probeMs = Date.now() - mark; lap('list_sessions');
  assert.ok(probeMs < 10000, `list_sessions took ${probeMs} ms under the MCP client env allowlist`);
  assert.ok(!sessions.isError, JSON.stringify(sessions)); assert.ok(Array.isArray(JSON.parse(sessions.content[0].text).sessions));
  console.log('PASS: isolated plugin runs without node_modules; 39 MCP tools, manifests and native hash verified.');
} finally { await c.close(); }
