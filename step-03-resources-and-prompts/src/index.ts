
import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/server";
import type { ServerNotifier } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

interface NotesKV {
  get<T>(key: string, type: "json"): Promise<T | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: {
    prefix?: string;
    cursor?: string;
  }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }>;
}

interface Env {
  NOTES: NotesKV;
}

interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

const noteSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const noteKey = (id: string) => `note:${id}`;

function createServer(notes: NotesKV, notify: ServerNotifier) {
  const server = new McpServer({
    name: "step-03-resources-and-prompts",
    version: "1.0.0",
  });

  // List all saved notes.
  server.registerTool(
    "list_notes",
    {
      description:
        "List all saved notes. Use this when the user asks what notes exist or wants to browse their notes.",
      inputSchema: {},
      outputSchema: {
        success: z.boolean(),
        count: z.number(),
        notes: z.array(noteSchema),
        message: z.string(),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async () => {
      try {
        const allKeys: string[] = [];
        let cursor: string | undefined;

        do {
          const result = await notes.list({
            prefix: "note:",
            ...(cursor ? { cursor } : {}),
          });

          allKeys.push(...result.keys.map((key) => key.name));
          cursor = result.list_complete ? undefined : result.cursor;
        } while (cursor);

        const savedNotes = await Promise.all(
          allKeys.map((key) => notes.get<Note>(key, "json")),
        );

        const validNotes = savedNotes.filter(
          (note): note is Note => note !== null,
        );

        return {
          content: [
            {
              type: "text" as const,
              text: `Found ${validNotes.length} saved note(s).`,
            },
          ],
          structuredContent: {
            success: true,
            count: validNotes.length,
            notes: validNotes,
            message: "Notes retrieved successfully.",
          },
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "Could not list notes. Please try again.",
            },
          ],
          structuredContent: {
            success: false,
            count: 0,
            notes: [],
            message: "Could not list notes. Please try again.",
          },
        };
      }
    },
  );

  // Get one note by ID.
  server.registerTool(
    "get_note",
    {
      description:
        "Retrieve one specific note by its ID. Use this when the user asks to read, open, or retrieve a particular note.",
      inputSchema: {
        id: z.string().trim().min(1).max(100),
      },
      outputSchema: {
        success: z.boolean(),
        note: noteSchema.nullable(),
        message: z.string(),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ id }) => {
      try {
        const note = await notes.get<Note>(noteKey(id), "json");

        if (!note) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Note "${id}" was not found. Check the ID or list available notes.`,
              },
            ],
            structuredContent: {
              success: false,
              note: null,
              message: `Note "${id}" was not found.`,
            },
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: `Retrieved note: ${note.title}`,
            },
          ],
          structuredContent: {
            success: true,
            note,
            message: "Note retrieved successfully.",
          },
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "Could not retrieve the note. Please try again.",
            },
          ],
          structuredContent: {
            success: false,
            note: null,
            message: "Could not retrieve the note. Please try again.",
          },
        };
      }
    },
  );

  // Create a new note.
  server.registerTool(
    "create_note",
    {
      description:
        "Create and save a new note. Use this when the user asks to remember, write down, or save new information as a note.",
      inputSchema: {
        title: z.string().trim().min(1).max(100),
        content: z.string().trim().min(1).max(5000),
      },
      outputSchema: {
        success: z.boolean(),
        note: noteSchema.nullable(),
        message: z.string(),
      },
    },
    async ({ title, content }) => {
      try {
        const now = new Date().toISOString();

        const note: Note = {
          id: crypto.randomUUID(),
          title,
          content,
          createdAt: now,
          updatedAt: now,
        };

        await notes.put(noteKey(note.id), JSON.stringify(note));

        // Notify connected clients that the resource list changed.
        notify.resourcesChanged();

        return {
          content: [
            {
              type: "text" as const,
              text: `Created note "${title}" with ID ${note.id}.`,
            },
          ],
          structuredContent: {
            success: true,
            note,
            message: "Note created successfully.",
          },
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "Could not create the note. Please try again.",
            },
          ],
          structuredContent: {
            success: false,
            note: null,
            message: "Could not create the note. Please try again.",
          },
        };
      }
    },
  );

  // Delete a note by ID.
  server.registerTool(
    "delete_note",
    {
      description:
        "Permanently delete a saved note by its ID. Use only when the user clearly asks to delete a specific note.",
      inputSchema: {
        id: z.string().trim().min(1).max(100),
      },
      outputSchema: {
        success: z.boolean(),
        message: z.string(),
      },
      annotations: {
        destructiveHint: true,
      },
    },
    async ({ id }) => {
      try {
        const key = noteKey(id);
        const existing = await notes.get<Note>(key, "json");

        if (!existing) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Note "${id}" was not found. No note was deleted.`,
              },
            ],
            structuredContent: {
              success: false,
              message: `Note "${id}" was not found.`,
            },
          };
        }

        await notes.delete(key);

        // Notify connected clients that the resource list changed.
        notify.resourcesChanged();

        return {
          content: [
            {
              type: "text" as const,
              text: `Deleted note "${existing.title}".`,
            },
          ],
          structuredContent: {
            success: true,
            message: "Note deleted successfully.",
          },
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: "Could not delete the note. Please try again.",
            },
          ],
          structuredContent: {
            success: false,
            message: "Could not delete the note. Please try again.",
          },
        };
      }
    },
  );

  // Expose saved notes as MCP resources.
  const noteTemplate = new ResourceTemplate("note://{id}", {
    list: async () => {
      const allKeys: string[] = [];
      let cursor: string | undefined;

      do {
        const result = await notes.list({
          prefix: "note:",
          ...(cursor ? { cursor } : {}),
        });

        allKeys.push(...result.keys.map((key) => key.name));
        cursor = result.list_complete ? undefined : result.cursor;
      } while (cursor);

      const savedNotes = await Promise.all(
        allKeys.map((key) => notes.get<Note>(key, "json")),
      );

      return {
        resources: savedNotes
          .filter((note): note is Note => note !== null)
          .map((note) => ({
            uri: `note://${note.id}`,
            name: note.title,
            description: `Saved note: ${note.title}`,
            mimeType: "text/plain",
          })),
      };
    },
  });

  server.registerResource(
    "notes",
    noteTemplate,
    {
      description: "Saved notes stored in the notes database.",
    },
    async (uri, variables) => {
      const id = Array.isArray(variables.id)
        ? variables.id[0]
        : variables.id;

      const note = await notes.get<Note>(
        noteKey(id),
        "json",
      );

      if (!note) {
        throw new Error(`Note "${id}" was not found.`);
      }

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/plain",
            text: note.content,
          },
        ],
      };
    },
  );

  // Prompt to summarize saved notes.
  server.registerPrompt(
    "summarize_notes",
    {
      description:
        "Summarize saved notes, optionally filtered by tag.",
      argsSchema: {
        tag: z.string().optional(),
      },
    },
    async ({ tag }) => {
      const filterText = tag
        ? `Only summarize notes related to this tag: ${tag}.`
        : "Summarize all available saved notes.";

      return {
        description: "Instructions for summarizing saved notes.",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Please summarize my saved notes.",
                filterText,
                "Use the list_notes and get_note tools to discover and retrieve notes.",
                "Use the available note:// resources to read note content.",
                "Organize the summary into key themes, important details, and action items.",
                "Do not invent information that is not present in the notes.",
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  return server;
}

// Keep one handler so subscriptions and notifications share the same bus.
let handler: ReturnType<typeof createMcpHandler>;

handler = createMcpHandler(() =>
  createServer(env.NOTES, handler.notify),
);

export default {
  fetch(request: Request, workerEnv: Env, ctx: ExecutionContext) {
    return handler(request, workerEnv, ctx);
  },
} satisfies ExportedHandler<Env>;
