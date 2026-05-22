import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getAuthClient } from "./auth.js";
import { AppsScriptClient } from "./apps-script-client.js";

// --- Auth & Client ---
const auth = await getAuthClient();
const client = new AppsScriptClient(auth);

// --- MCP Server ---
const server = new McpServer({
  name: "google-sheets-apps-script",
  version: "1.0.0",
});

// Helper: wrap tool handler with error handling
function handler(fn) {
  return async (params) => {
    try {
      const result = await fn(params);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      const msg = error.response?.data?.error?.message || error.message;
      return {
        content: [{ type: "text", text: `Error: ${msg}` }],
        isError: true,
      };
    }
  };
}

// --- Tool Definitions ---

server.tool(
  "gas_list_projects",
  "List all Google Apps Script projects accessible to the authenticated user.",
  {
    pageSize: z
      .number()
      .optional()
      .describe("Max results to return (default 20)"),
    query: z
      .string()
      .optional()
      .describe("Additional Drive query filter (e.g. name contains 'test')"),
  },
  handler(async ({ pageSize, query }) => {
    return client.listProjects(pageSize || 20, query);
  })
);

server.tool(
  "gas_create_project",
  "Create a new Apps Script project. Provide parentId to bind it to an existing Google Sheet, or omit for a standalone project.",
  {
    title: z.string().describe("Project name"),
    parentId: z
      .string()
      .optional()
      .describe("Google Sheet ID to bind the script to"),
  },
  handler(async ({ title, parentId }) => {
    return client.createProject(title, parentId);
  })
);

server.tool(
  "gas_get_project",
  "Get project metadata including title, createTime, updateTime, and parentId.",
  {
    scriptId: z.string().describe("The script project ID"),
  },
  handler(async ({ scriptId }) => {
    return client.getProject(scriptId);
  })
);

server.tool(
  "gas_get_content",
  "Get all files in a script project (Code.gs, appsscript.json, etc.) with their full source code.",
  {
    scriptId: z.string().describe("The script project ID"),
  },
  handler(async ({ scriptId }) => {
    return client.getProjectContent(scriptId);
  })
);

server.tool(
  "gas_update_content",
  `Update all files in a script project. This is a FULL REPLACEMENT - you must include ALL files including the appsscript.json manifest.

File types:
- SERVER_JS: for .gs files (server-side JavaScript)
- HTML: for .html files (client-side HTML/JS/CSS)
- JSON: for appsscript.json manifest only

Tip: call gas_get_content first to get existing files, modify what you need, then send all files back.`,
  {
    scriptId: z.string().describe("The script project ID"),
    files: z
      .array(
        z.object({
          name: z.string().describe("File name without extension"),
          type: z
            .enum(["SERVER_JS", "HTML", "JSON"])
            .describe("File type"),
          source: z.string().describe("Full file source code"),
        })
      )
      .describe("Array of all files to set in the project"),
  },
  handler(async ({ scriptId, files }) => {
    return client.updateProjectContent(scriptId, files);
  })
);

server.tool(
  "gas_create_version",
  "Create a new immutable version of the script. Required before creating a deployment.",
  {
    scriptId: z.string().describe("The script project ID"),
    description: z.string().optional().describe("Version description"),
  },
  handler(async ({ scriptId, description }) => {
    return client.createVersion(scriptId, description);
  })
);

server.tool(
  "gas_list_versions",
  "List all versions of a script project.",
  {
    scriptId: z.string().describe("The script project ID"),
  },
  handler(async ({ scriptId }) => {
    return client.listVersions(scriptId);
  })
);

server.tool(
  "gas_deploy",
  "Create a versioned deployment of the script. You must create a version first with gas_create_version.",
  {
    scriptId: z.string().describe("The script project ID"),
    versionNumber: z.number().describe("Version number to deploy"),
    description: z.string().optional().describe("Deployment description"),
  },
  handler(async ({ scriptId, versionNumber, description }) => {
    return client.createDeployment(scriptId, versionNumber, description);
  })
);

server.tool(
  "gas_list_deployments",
  "List all deployments for a script project.",
  {
    scriptId: z.string().describe("The script project ID"),
  },
  handler(async ({ scriptId }) => {
    return client.listDeployments(scriptId);
  })
);

server.tool(
  "gas_update_deployment",
  "Update an existing deployment to point to a different version.",
  {
    scriptId: z.string().describe("The script project ID"),
    deploymentId: z.string().describe("The deployment ID to update"),
    versionNumber: z.number().describe("New version number to deploy"),
    description: z.string().optional().describe("Updated description"),
  },
  handler(async ({ scriptId, deploymentId, versionNumber, description }) => {
    return client.updateDeployment(
      scriptId,
      deploymentId,
      versionNumber,
      description
    );
  })
);

server.tool(
  "gas_delete_deployment",
  "Delete a deployment from a script project.",
  {
    scriptId: z.string().describe("The script project ID"),
    deploymentId: z.string().describe("The deployment ID to delete"),
  },
  handler(async ({ scriptId, deploymentId }) => {
    return client.deleteDeployment(scriptId, deploymentId);
  })
);

server.tool(
  "gas_run_script",
  "Execute a function in a deployed script. The script must be deployed as an API executable with appropriate permissions.",
  {
    scriptId: z.string().describe("The script project ID"),
    functionName: z.string().describe("Function name to execute"),
    parameters: z
      .array(z.any())
      .optional()
      .describe("Array of parameters to pass to the function"),
  },
  handler(async ({ scriptId, functionName, parameters }) => {
    return client.runScript(scriptId, functionName, parameters);
  })
);

// --- Sheets Tools ---

server.tool(
  "sheets_create",
  "Create a new Google Spreadsheet. Returns the spreadsheet ID for use with other tools.",
  {
    title: z.string().describe("Spreadsheet title"),
    folderId: z
      .string()
      .optional()
      .describe("Google Drive folder ID to create the spreadsheet in"),
  },
  handler(async ({ title, folderId }) => {
    return client.createSpreadsheet(title, folderId);
  })
);

server.tool(
  "sheets_list",
  "List Google Spreadsheets accessible to the authenticated user.",
  {
    pageSize: z.number().optional().describe("Max results (default 20)"),
    query: z
      .string()
      .optional()
      .describe("Additional Drive query filter (e.g. name contains 'Budget')"),
  },
  handler(async ({ pageSize, query }) => {
    return client.listSpreadsheets(pageSize || 20, query);
  })
);

server.tool(
  "sheets_get_info",
  "Get spreadsheet metadata: title, sheet tabs (with IDs, row/column counts), and named ranges.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
  },
  handler(async ({ spreadsheetId }) => {
    return client.getSpreadsheetInfo(spreadsheetId);
  })
);

server.tool(
  "sheets_summary",
  "Get a quick overview of a spreadsheet: all sheet tabs with headers and 2 sample rows. Great for understanding sheet structure before reading data.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
  },
  handler(async ({ spreadsheetId }) => {
    return client.getSpreadsheetSummary(spreadsheetId);
  })
);

server.tool(
  "sheets_read",
  "Read values from a range. Use A1 notation (e.g. 'Sheet1!A1:C10', 'A:C', 'Sheet1').",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    range: z.string().describe("A1 notation range (e.g. 'Sheet1!A1:C10')"),
    valueRenderOption: z
      .enum(["FORMATTED_VALUE", "UNFORMATTED_VALUE", "FORMULA"])
      .optional()
      .describe("How values should be rendered (default FORMATTED_VALUE)"),
  },
  handler(async ({ spreadsheetId, range, valueRenderOption }) => {
    return client.readRange(spreadsheetId, range, valueRenderOption);
  })
);

server.tool(
  "sheets_read_formulas",
  "Read formulas from a range (returns formulas instead of computed values).",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    range: z.string().describe("A1 notation range"),
  },
  handler(async ({ spreadsheetId, range }) => {
    return client.readFormulas(spreadsheetId, range);
  })
);

server.tool(
  "sheets_batch_read",
  "Read multiple ranges in a single API call. More efficient than multiple sheets_read calls.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    ranges: z
      .array(z.string())
      .describe("Array of A1 notation ranges"),
    valueRenderOption: z
      .enum(["FORMATTED_VALUE", "UNFORMATTED_VALUE", "FORMULA"])
      .optional()
      .describe("How values should be rendered"),
  },
  handler(async ({ spreadsheetId, ranges, valueRenderOption }) => {
    return client.batchRead(spreadsheetId, ranges, valueRenderOption);
  })
);

server.tool(
  "sheets_write",
  "Write values to a range. Overwrites existing data in the range.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    range: z.string().describe("A1 notation range to write to"),
    values: z
      .array(z.array(z.any()))
      .describe("2D array of values (rows x columns)"),
    valueInputOption: z
      .enum(["USER_ENTERED", "RAW"])
      .optional()
      .describe("USER_ENTERED parses formulas/dates, RAW stores as-is (default USER_ENTERED)"),
  },
  handler(async ({ spreadsheetId, range, values, valueInputOption }) => {
    return client.writeRange(spreadsheetId, range, values, valueInputOption);
  })
);

server.tool(
  "sheets_append",
  "Append rows after the last row with data in a range. Does not overwrite existing data.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    range: z.string().describe("A1 notation range (data appended after last row in this range)"),
    values: z
      .array(z.array(z.any()))
      .describe("2D array of rows to append"),
    valueInputOption: z
      .enum(["USER_ENTERED", "RAW"])
      .optional()
      .describe("USER_ENTERED parses formulas/dates, RAW stores as-is"),
  },
  handler(async ({ spreadsheetId, range, values, valueInputOption }) => {
    return client.appendRows(spreadsheetId, range, values, valueInputOption);
  })
);

server.tool(
  "sheets_batch_write",
  "Write to multiple ranges in a single API call.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    data: z
      .array(
        z.object({
          range: z.string().describe("A1 notation range"),
          values: z.array(z.array(z.any())).describe("2D array of values"),
        })
      )
      .describe("Array of {range, values} objects"),
    valueInputOption: z
      .enum(["USER_ENTERED", "RAW"])
      .optional()
      .describe("How input is interpreted"),
  },
  handler(async ({ spreadsheetId, data, valueInputOption }) => {
    return client.batchWrite(spreadsheetId, data, valueInputOption);
  })
);

server.tool(
  "sheets_clear",
  "Clear all values from a range (keeps formatting).",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    range: z.string().describe("A1 notation range to clear"),
  },
  handler(async ({ spreadsheetId, range }) => {
    return client.clearRange(spreadsheetId, range);
  })
);

server.tool(
  "sheets_find",
  "Search for text within a spreadsheet. Returns matching cells with row, column, and value.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    searchText: z.string().describe("Text to search for (case-insensitive)"),
    range: z
      .string()
      .optional()
      .describe("A1 notation range to search in (default: entire sheet)"),
  },
  handler(async ({ spreadsheetId, searchText, range }) => {
    return client.findInSheet(spreadsheetId, searchText, range);
  })
);

server.tool(
  "sheets_add_tab",
  "Add a new sheet tab to a spreadsheet.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    title: z.string().describe("New tab name"),
    rowCount: z.number().optional().describe("Number of rows (default: Google default)"),
    columnCount: z.number().optional().describe("Number of columns (default: 26)"),
  },
  handler(async ({ spreadsheetId, title, rowCount, columnCount }) => {
    return client.addSheet(spreadsheetId, title, rowCount, columnCount);
  })
);

server.tool(
  "sheets_delete_tab",
  "Delete a sheet tab from a spreadsheet. Use sheets_get_info to find the sheetId.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID (not the name)"),
  },
  handler(async ({ spreadsheetId, sheetId }) => {
    return client.deleteSheet(spreadsheetId, sheetId);
  })
);

server.tool(
  "sheets_rename_tab",
  "Rename a sheet tab.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    newTitle: z.string().describe("New tab name"),
  },
  handler(async ({ spreadsheetId, sheetId, newTitle }) => {
    return client.renameSheet(spreadsheetId, sheetId, newTitle);
  })
);

server.tool(
  "sheets_duplicate_tab",
  "Duplicate a sheet tab within the same spreadsheet.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID to duplicate"),
    newTitle: z.string().describe("Name for the duplicate"),
    insertIndex: z.number().optional().describe("Position for the new tab (0-based)"),
  },
  handler(async ({ spreadsheetId, sheetId, newTitle, insertIndex }) => {
    return client.duplicateSheet(spreadsheetId, sheetId, newTitle, insertIndex);
  })
);

server.tool(
  "sheets_insert_rows_columns",
  "Insert empty rows or columns at a specific position.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    dimension: z.enum(["ROWS", "COLUMNS"]).describe("ROWS or COLUMNS"),
    startIndex: z.number().describe("Start index (0-based, inclusive)"),
    endIndex: z.number().describe("End index (0-based, exclusive). Insert count = endIndex - startIndex"),
  },
  handler(async ({ spreadsheetId, sheetId, dimension, startIndex, endIndex }) => {
    return client.insertRowsOrColumns(spreadsheetId, sheetId, dimension, startIndex, endIndex);
  })
);

server.tool(
  "sheets_delete_rows_columns",
  "Delete rows or columns from a sheet.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    dimension: z.enum(["ROWS", "COLUMNS"]).describe("ROWS or COLUMNS"),
    startIndex: z.number().describe("Start index (0-based, inclusive)"),
    endIndex: z.number().describe("End index (0-based, exclusive)"),
  },
  handler(async ({ spreadsheetId, sheetId, dimension, startIndex, endIndex }) => {
    return client.deleteRowsOrColumns(spreadsheetId, sheetId, dimension, startIndex, endIndex);
  })
);

server.tool(
  "sheets_format",
  `Format cells in a range. Format object supports:
- textFormat: { bold, italic, fontSize, foregroundColorStyle: { rgbColor: {red,green,blue} } }
- backgroundColor: { red, green, blue } (0-1 floats)
- horizontalAlignment: "LEFT" | "CENTER" | "RIGHT"
- numberFormat: { type: "NUMBER"|"CURRENCY"|"DATE"|"PERCENT", pattern: "..." }
- borders, wrapStrategy, etc.`,
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    range: z
      .object({
        startRowIndex: z.number(),
        endRowIndex: z.number(),
        startColumnIndex: z.number(),
        endColumnIndex: z.number(),
      })
      .describe("Grid range (0-based indices, exclusive end)"),
    format: z.record(z.any()).describe("Format object (see description for structure)"),
  },
  handler(async ({ spreadsheetId, sheetId, range, format }) => {
    return client.formatCells(spreadsheetId, sheetId, range, format);
  })
);

server.tool(
  "sheets_sort",
  "Sort a range by one or more columns.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    range: z
      .object({
        startRowIndex: z.number(),
        endRowIndex: z.number(),
        startColumnIndex: z.number(),
        endColumnIndex: z.number(),
      })
      .describe("Grid range to sort (0-based indices)"),
    sortSpecs: z
      .array(
        z.object({
          dimensionIndex: z.number().describe("Column index to sort by (0-based)"),
          sortOrder: z.enum(["ASCENDING", "DESCENDING"]),
        })
      )
      .describe("Sort specifications"),
  },
  handler(async ({ spreadsheetId, sheetId, range, sortSpecs }) => {
    return client.sortRange(spreadsheetId, sheetId, range, sortSpecs);
  })
);

server.tool(
  "sheets_merge_cells",
  "Merge cells in a range.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    range: z
      .object({
        startRowIndex: z.number(),
        endRowIndex: z.number(),
        startColumnIndex: z.number(),
        endColumnIndex: z.number(),
      })
      .describe("Grid range to merge"),
    mergeType: z
      .enum(["MERGE_ALL", "MERGE_COLUMNS", "MERGE_ROWS"])
      .optional()
      .describe("How to merge (default MERGE_ALL)"),
  },
  handler(async ({ spreadsheetId, sheetId, range, mergeType }) => {
    return client.mergeCells(spreadsheetId, sheetId, range, mergeType);
  })
);

server.tool(
  "sheets_freeze",
  "Freeze rows and/or columns (pin headers).",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    frozenRowCount: z.number().optional().describe("Number of rows to freeze from top"),
    frozenColumnCount: z.number().optional().describe("Number of columns to freeze from left"),
  },
  handler(async ({ spreadsheetId, sheetId, frozenRowCount, frozenColumnCount }) => {
    return client.freezeRowsAndColumns(spreadsheetId, sheetId, frozenRowCount, frozenColumnCount);
  })
);

server.tool(
  "sheets_auto_resize",
  "Auto-resize columns to fit their content.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    startIndex: z.number().describe("Start column index (0-based)"),
    endIndex: z.number().describe("End column index (0-based, exclusive)"),
  },
  handler(async ({ spreadsheetId, sheetId, startIndex, endIndex }) => {
    return client.autoResizeColumns(spreadsheetId, sheetId, startIndex, endIndex);
  })
);

server.tool(
  "sheets_add_chart",
  `Add a chart to a sheet. Chart spec follows the Google Sheets API ChartSpec format.

Example for a basic column chart:
{
  "title": "Sales by Month",
  "basicChart": {
    "chartType": "COLUMN",
    "domains": [{ "domain": { "sourceRange": { "sources": [{ "sheetId": 0, "startRowIndex": 0, "endRowIndex": 10, "startColumnIndex": 0, "endColumnIndex": 1 }] } } }],
    "series": [{ "series": { "sourceRange": { "sources": [{ "sheetId": 0, "startRowIndex": 0, "endRowIndex": 10, "startColumnIndex": 1, "endColumnIndex": 2 }] } } }]
  }
}

Supported chart types: COLUMN, BAR, LINE, AREA, PIE, SCATTER, COMBO, HISTOGRAM`,
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The sheet/tab ID where the chart will be placed"),
    chartSpec: z.record(z.any()).describe("Google Sheets ChartSpec object"),
  },
  handler(async ({ spreadsheetId, sheetId, chartSpec }) => {
    return client.addChart(spreadsheetId, sheetId, chartSpec);
  })
);

server.tool(
  "sheets_conditional_format",
  `Add conditional formatting to a range.

Rule format - use booleanRule for conditions:
{
  "booleanRule": {
    "condition": { "type": "NUMBER_GREATER", "values": [{ "userEnteredValue": "100" }] },
    "format": { "backgroundColor": { "red": 0, "green": 1, "blue": 0 } }
  }
}

Condition types: NUMBER_GREATER, NUMBER_LESS, TEXT_CONTAINS, TEXT_EQ, CUSTOM_FORMULA, etc.`,
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    sheetId: z.number().describe("The numeric sheet/tab ID"),
    range: z
      .object({
        startRowIndex: z.number(),
        endRowIndex: z.number(),
        startColumnIndex: z.number(),
        endColumnIndex: z.number(),
      })
      .describe("Grid range to apply formatting to"),
    rule: z.record(z.any()).describe("Conditional format rule (see description)"),
  },
  handler(async ({ spreadsheetId, sheetId, range, rule }) => {
    return client.setConditionalFormatting(spreadsheetId, sheetId, range, rule);
  })
);

server.tool(
  "sheets_share",
  "Share a spreadsheet with a user by email.",
  {
    spreadsheetId: z.string().describe("The spreadsheet ID"),
    email: z.string().describe("Email address to share with"),
    role: z
      .enum(["reader", "commenter", "writer"])
      .optional()
      .describe("Permission role (default: writer)"),
  },
  handler(async ({ spreadsheetId, email, role }) => {
    return client.shareSpreadsheet(spreadsheetId, email, role);
  })
);

// --- Start ---
const transport = new StdioServerTransport();
await server.connect(transport);
