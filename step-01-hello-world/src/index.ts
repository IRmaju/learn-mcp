
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function createServer() {
  const server = new McpServer({
    name: "hello-world-mcp",
    version: "1.0.0",
  });

  // Tool 1: Greet a person by name.
  server.registerTool(
    "greet",
    {
      description: "Greet a person by name.",
      inputSchema: {
        name: z.string().trim().min(1, "Name cannot be empty"),
      },
    },
    async ({ name }) => ({
      content: [
        {
          type: "text",
          text: `Hello, ${name}! Welcome to our MCP server.`,
        },
      ],
    }),
  );

  // Tool 2: Get the current time in a timezone.
  server.registerTool(
    "get_time",
    {
      description: "Get the current date and time for an IANA timezone. Defaults to UTC.",
      inputSchema: {
        timezone: z.string().optional(),
      },
    },
    async ({ timezone }) => {
      const selectedTimezone = timezone ?? "UTC";

      if (!selectedTimezone.trim()) {
        throw new Error("Timezone cannot be empty.");
      }

      try {
        const currentTime = new Date().toLocaleString("en-US", {
          timeZone: selectedTimezone,
          dateStyle: "full",
          timeStyle: "long",
        });

        return {
          content: [
            {
              type: "text",
              text: `Current time in ${selectedTimezone}: ${currentTime}`,
            },
          ],
        };
      } catch {
        throw new Error(`Invalid timezone: ${selectedTimezone}`);
      }
    },
  );

  return server;
}

// Create the handler once; each request gets a fresh server.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler;
