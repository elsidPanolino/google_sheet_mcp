# Google Sheets & Apps Script MCP Server

A [Model Context Protocol](https://modelcontextprotocol.io) server that gives MCP clients (Claude Code, Claude Desktop, etc.) direct access to **Google Sheets**, **Google Drive**, and **Google Apps Script** through the official Google APIs.

Once connected, your assistant can create and edit spreadsheets, read/write ranges, manage tabs, format cells, add charts, share files, and create/deploy/run Apps Script projects — all via natural language.

## Features

- **38 tools** covering Sheets CRUD, formatting, structure, search, sharing, and the full Apps Script project lifecycle (create → version → deploy → run).
- OAuth2 user authentication with **automatic token refresh** and on-disk persistence.
- Batch read/write tools to minimize API round-trips.
- Optional Google Drive folder placement when creating spreadsheets.

## Requirements

- Node.js 18+ (developed on Node 22)
- A Google Cloud project with the **Google Sheets API**, **Google Drive API**, and **Apps Script API** enabled
- OAuth2 **Web application** credentials (Client ID + Client secret)

## Setup

### 1. Install

```bash
git clone https://github.com/elsidPanolino/google_sheet_mcp.git
cd google_sheet_mcp
npm install
```

### 2. Create Google OAuth credentials

1. In the [Google Cloud Console](https://console.cloud.google.com/), create (or pick) a project.
2. Enable the **Google Sheets API**, **Google Drive API**, and **Apps Script API**.
3. Under **APIs & Services → Credentials**, create an **OAuth client ID** of type **Web application**.
4. Add `http://localhost:3000/oauth2callback` as an authorized redirect URI.

### 3. Configure environment

Copy the example file and fill in your credentials:

```bash
cp .env.example .env
```

```ini
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth2callback
TOKEN_PATH=./tokens/google-tokens.json
```

### 4. Authenticate (one time)

```bash
npm run auth
```

This opens a browser window for the Google consent screen. The resulting tokens are saved to `TOKEN_PATH` and refreshed automatically afterward.

The following OAuth scopes are requested:

```
script.projects   script.deployments   script.processes   drive   spreadsheets
```

### 5. Run the server

```bash
npm start
```

The server speaks MCP over **stdio**.

## Connecting to a client

### Claude Code

```bash
claude mcp add google-sheets -- node /absolute/path/to/google_sheet_mcp/src/index.js
```

### Claude Desktop (or any MCP client)

Add to your client's MCP config (e.g. `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "google-sheets": {
      "command": "node",
      "args": ["/absolute/path/to/google_sheet_mcp/src/index.js"]
    }
  }
}
```

## Tools

### Apps Script (12)

| Tool | Description |
| --- | --- |
| `gas_list_projects` | List all Apps Script projects accessible to the user. |
| `gas_create_project` | Create a project (bind to a Sheet via `parentId`, or standalone). |
| `gas_get_project` | Get project metadata (title, timestamps, parentId). |
| `gas_get_content` | Get all files in a project with full source. |
| `gas_update_content` | Replace all files in a project (**full replacement**, include the manifest). |
| `gas_create_version` | Create an immutable version (required before deploying). |
| `gas_list_versions` | List all versions of a project. |
| `gas_deploy` | Create a versioned deployment. |
| `gas_list_deployments` | List a project's deployments. |
| `gas_update_deployment` | Point a deployment at a different version. |
| `gas_delete_deployment` | Delete a deployment. |
| `gas_run_script` | Run a function in a script deployed as an API executable. |

### Sheets — Create & inspect

| Tool | Description |
| --- | --- |
| `sheets_create` | Create a spreadsheet (optionally inside a Drive `folderId`). |
| `sheets_list` | List accessible spreadsheets. |
| `sheets_get_info` | Metadata: title, tabs (IDs, dimensions), named ranges. |
| `sheets_summary` | Quick overview: every tab with headers + 2 sample rows. |

### Sheets — Read

| Tool | Description |
| --- | --- |
| `sheets_read` | Read values from an A1 range. |
| `sheets_read_formulas` | Read formulas (instead of computed values). |
| `sheets_batch_read` | Read multiple ranges in one call. |

### Sheets — Write

| Tool | Description |
| --- | --- |
| `sheets_write` | Write values to a range (overwrites). |
| `sheets_append` | Append rows after the last data row. |
| `sheets_batch_write` | Write to multiple ranges in one call. |
| `sheets_clear` | Clear values from a range (keeps formatting). |

### Sheets — Search

| Tool | Description |
| --- | --- |
| `sheets_find` | Find text in a spreadsheet; returns matching cells. |

### Sheets — Tabs

| Tool | Description |
| --- | --- |
| `sheets_add_tab` | Add a new tab. |
| `sheets_delete_tab` | Delete a tab by sheetId. |
| `sheets_rename_tab` | Rename a tab. |
| `sheets_duplicate_tab` | Duplicate a tab within the spreadsheet. |

### Sheets — Structure & formatting

| Tool | Description |
| --- | --- |
| `sheets_insert_rows_columns` | Insert empty rows/columns at a position. |
| `sheets_delete_rows_columns` | Delete rows/columns. |
| `sheets_format` | Format cells (numbers, fonts, colors, borders, alignment). |
| `sheets_sort` | Sort a range by one or more columns. |
| `sheets_merge_cells` | Merge cells in a range. |
| `sheets_freeze` | Freeze rows and/or columns. |
| `sheets_auto_resize` | Auto-resize columns to fit content. |
| `sheets_add_chart` | Add a chart (Google Sheets API ChartSpec). |
| `sheets_conditional_format` | Add conditional formatting to a range. |

### Sheets — Sharing

| Tool | Description |
| --- | --- |
| `sheets_share` | Share a spreadsheet with a user by email. |

## Conventions

- Ranges use **A1 notation** (e.g. `'Sheet1'!A1:C10`, `A:C`, or just `Sheet1`).
- Grid operations use **0-based** indices with an **exclusive** end.
- `gas_update_content` is a **full replacement** — fetch existing files first and include them all (plus `appsscript.json`).
- `gas_run_script` requires the script to be deployed as an **API executable**.

## Project structure

```
src/
  index.js               MCP entry point + tool definitions
  apps-script-client.js  Google API wrapper (Sheets, Drive, Apps Script)
  auth.js                OAuth2 flow with token persistence
.env.example             Template for OAuth credentials
```

## Security

- `.env` and `tokens/` are git-ignored — **never commit your credentials or tokens**.
- Tokens grant full Drive and Sheets access for the authenticated account; treat `tokens/google-tokens.json` as a secret.

## License

MIT
