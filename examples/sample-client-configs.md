# Sample Client Configurations (Multi-Platform MCP Wiring)

Generate personalized absolute-path configurations on any OS by running:

```bash
node bin/cli.mjs configure --client all
# Or safely merge into an existing config file with automatic .bak backup:
node bin/cli.mjs configure --client antigravity --write
```

---

## 1. Google Antigravity 2.0

- **Config File:** `~/.gemini/config/mcp_config.json` (Windows: `%USERPROFILE%\.gemini\config\mcp_config.json`)

```json
{
  "mcpServers": {
    "brand-brain": {
      "command": "node",
      "args": [
        "/abs/path/to/brand-brain-mcp/bin/cli.mjs",
        "serve",
        "--stdio",
        "--vault",
        "/abs/path/to/brand-brain-mcp/vault"
      ]
    }
  }
}
```

---

## 2. Claude Code

- **CLI One-Liner:**
  ```bash
  claude mcp add --transport stdio brand-brain -- node "/abs/path/to/brand-brain-mcp/bin/cli.mjs" serve --stdio --vault "/abs/path/to/brand-brain-mcp/vault"
  ```
- **Project `.mcp.json`:**
  ```json
  {
    "mcpServers": {
      "brand-brain": {
        "command": "node",
        "args": [
          "/abs/path/to/brand-brain-mcp/bin/cli.mjs",
          "serve",
          "--stdio",
          "--vault",
          "/abs/path/to/brand-brain-mcp/vault"
        ],
        "env": {
          "BRAND_BRAIN_VAULT": "/abs/path/to/brand-brain-mcp/vault"
        }
      }
    }
  }
  ```

---

## 3. Cursor

- **Project `.cursor/mcp.json`:**
```json
{
  "mcpServers": {
    "brand-brain": {
      "command": "node",
      "args": [
        "/abs/path/to/brand-brain-mcp/bin/cli.mjs",
        "serve",
        "--stdio",
        "--vault",
        "/abs/path/to/brand-brain-mcp/vault"
      ]
    }
  }
}
```

---

## 4. Claude Desktop

- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Linux:** `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "brand-brain": {
      "command": "node",
      "args": [
        "/abs/path/to/brand-brain-mcp/bin/cli.mjs",
        "serve",
        "--stdio",
        "--vault",
        "/abs/path/to/brand-brain-mcp/vault"
      ]
    }
  }
}
```

---

## 5. OpenAI Codex

- **Config File:** `~/.codex/config.toml`

```toml
[mcp_servers.brand-brain]
command = "node"
args = ["/abs/path/to/brand-brain-mcp/bin/cli.mjs", "serve", "--stdio", "--vault", "/abs/path/to/brand-brain-mcp/vault"]
```

---

## 6. Streamable HTTP Endpoint Mode (Localhost-Bound)

Start server with Bearer authentication:
```bash
node bin/cli.mjs serve --http --port 3333 --token "replace-with-random-secret" --watch
```

Generate HTTP client config:
```bash
node bin/cli.mjs configure --client antigravity --http-url http://127.0.0.1:3333/mcp
```
