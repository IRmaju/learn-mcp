import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SELF } from "cloudflare:test";

const client = new Client({
  name: "concurrency-test",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://localhost/mcp"),
  {
    fetch: (input, init) => {
      const request = new Request(input, init);
      const headers = new Headers(request.headers);
      headers.set("mcp-session-id", "concurrency-test");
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

describe("MCP concurrency", () => {
  it("handles 20 concurrent create_note calls", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        client.callTool({
          name: "create_note",
          arguments: {
            title: `Concurrent Note ${index + 1}`,
            content: `Content for note ${index + 1}`,
          },
        }),
      ),
    );

    expect(results).toHaveLength(20);

    results.forEach((result) => {
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toMatchObject({
        success: true,
        message: "Note created successfully.",
      });
    });
  });
});