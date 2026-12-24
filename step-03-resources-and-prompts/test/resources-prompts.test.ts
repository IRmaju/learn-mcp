
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SELF } from "cloudflare:test";

const client = new Client({
  name: "resources-prompts-test",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://localhost/mcp"),
  {
    fetch: (input, init) => {
      const request = new Request(input, init);
      const headers = new Headers(request.headers);
      headers.set("mcp-session-id", "resources-prompts-test");
      headers.set("host", "localhost");
      return SELF.fetch(new Request(request, { headers }));
    },
  },
);

beforeAll(async () => {
  await client.connect(transport);
});

afterAll(async () => {
  await client.close();
});

describe("MCP resources and prompts", () => {
  it("lists notes as resources", async () => {
    const result = await client.listResources();

    expect(result.resources).toBeDefined();
    expect(Array.isArray(result.resources)).toBe(true);
  });

  it("reads a note resource", async () => {
    const created = await client.callTool({
      name: "create_note",
      arguments: {
        title: "Resource Test Note",
        content: "This note is available as an MCP resource.",
      },
    });

    expect(created.isError).not.toBe(true);

    const result = await client.listResources();

    const noteResource = result.resources.find(
      (resource) => resource.name.includes("Resource Test Note"),
    );

    expect(noteResource).toBeDefined();

    if (!noteResource) return;

    const contents = await client.readResource({
      uri: noteResource.uri,
    });

    expect(contents.contents).toBeDefined();
    expect(JSON.stringify(contents.contents)).toContain(
      "This note is available as an MCP resource.",
    );
  });

  it("lists the summarize_notes prompt", async () => {
    const result = await client.listPrompts();

    expect(
      result.prompts.some((prompt) => prompt.name === "summarize_notes"),
    ).toBe(true);
  });

  it("gets the summarize_notes prompt", async () => {
    const result = await client.getPrompt({
      name: "summarize_notes",
      arguments: {},
    });

    expect(result.messages).toBeDefined();
    expect(result.messages.length).toBeGreaterThan(0);
  });
});
