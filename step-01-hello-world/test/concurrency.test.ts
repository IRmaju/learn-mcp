
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SELF } from "cloudflare:test";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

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
      headers.set("Host", new URL(request.url).host);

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
  it("handles 20 concurrent greet calls", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        client.callTool({
          name: "greet",
          arguments: { name: `User ${index + 1}` },
        }),
      ),
    );

    expect(results).toHaveLength(20);

    results.forEach((result, index) => {
      expect(result.content).toContainEqual({
        type: "text",
        text: `Hello, User ${index + 1}! Welcome to our MCP server.`,
      });
    });
  });
});

