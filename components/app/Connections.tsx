"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { IconCheck, IconCopy, IconKey, IconTerminal, IconTrash } from "../icons";
import { Button, Spinner, cx } from "../ui";

interface Key {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

type Client = "claude-code" | "claude-desktop" | "cursor" | "chatgpt" | "other";
const CLIENTS: Array<{ id: Client; label: string }> = [
  { id: "claude-code", label: "Claude Code" },
  { id: "claude-desktop", label: "Claude Desktop" },
  { id: "cursor", label: "Cursor" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "other", label: "Other MCP clients" },
];

const TOOLS = [
  ["volt_create_video", "Make a video from Drive, Dropbox or direct video links"],
  ["volt_upload_files", "Get upload links for files on your computer"],
  ["volt_start_video", "Start editing uploaded files"],
  ["volt_get_video", "Check progress and get the download link"],
  ["volt_edit_video", "Change a video in plain words"],
  ["volt_list_videos", "List your recent videos"],
  ["volt_list_styles", "See styles, caption looks and formats"],
];

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-edge-2 bg-night-3 px-2 text-[11px] text-snow/80 hover:text-snow"
    >
      {done ? <IconCheck className="size-3.5 text-volt" /> : <IconCopy className="size-3.5" />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Code({ children }: { children: string }) {
  return (
    <div className="relative">
      <pre className="scroll-thin overflow-x-auto rounded-xl border border-edge bg-black/50 p-4 pr-20 font-mono text-[12px] leading-relaxed text-snow/85">{children}</pre>
      <div className="absolute right-2 top-2">
        <Copy text={children} />
      </div>
    </div>
  );
}

export function Connections({ endpoint }: { endpoint: string }) {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [name, setName] = useState("My AI assistant");
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [client, setClient] = useState<Client>("claude-code");
  const [error, setError] = useState<string | null>(null);

  const load = () => api<{ keys: Key[] }>("/api/keys").then((r) => setKeys(r.keys));
  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    setError(null);
    setCreating(true);
    try {
      const r = await api<{ key: string }>("/api/keys", { body: { name } });
      setFresh(r.key);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the key.");
    } finally {
      setCreating(false);
    }
  };

  const key = fresh ?? "volt_sk_YOUR_KEY";
  const localhost = /localhost|127\.0\.0\.1/.test(endpoint);
  const snippets: Record<Client, { steps: string[]; code?: string; note?: string }> = {
    "claude-code": {
      steps: ["Run this in your terminal, then restart Claude Code.", "Ask: “Use Volt to turn these clips into a 30-second reel: <links>”."],
      code: `claude mcp add --transport http volt ${endpoint} \\\n  --header "Authorization: Bearer ${key}"`,
    },
    "claude-desktop": {
      steps: ["Open Settings → Developer → Edit Config (claude_desktop_config.json).", "Add Volt under mcpServers, save and restart Claude Desktop."],
      code: JSON.stringify(
        { mcpServers: { volt: { command: "npx", args: ["-y", "mcp-remote", endpoint, "--header", "Authorization:${VOLT_AUTH}"], env: { VOLT_AUTH: `Bearer ${key}` } } } },
        null,
        2,
      ),
    },
    cursor: {
      steps: ["Open ~/.cursor/mcp.json (or Settings → MCP → Add new server).", "Paste this and save — Volt's tools appear in the agent."],
      code: JSON.stringify({ mcpServers: { volt: { url: endpoint, headers: { Authorization: `Bearer ${key}` } } } }, null, 2),
    },
    chatgpt: {
      steps: ["In ChatGPT, open Settings → Apps & Connectors → Advanced, and turn on Developer mode.", "Create a connector with this URL and no authentication."],
      code: `${endpoint}?key=${key}`,
      note: "ChatGPT can't send custom headers, so the key goes in the URL — treat that URL like a password. ChatGPT also needs a public https address, so this works after Volt is deployed (not on localhost).",
    },
    other: {
      steps: ["Use the Streamable HTTP transport with these settings."],
      code: `URL:     ${endpoint}\nHeader:  Authorization: Bearer ${key}`,
    },
  };
  const s = snippets[client];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Connections</h1>
      <p className="mt-2 max-w-2xl text-fog">Edit with Volt AI right in the editor — or connect the AI you already use. Same editor, same results.</p>

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="rounded-[24px] border border-edge bg-night-2 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-volt text-lg font-black text-ink">V</span>
            <div>
              <p className="font-medium">Volt AI</p>
              <p className="text-xs text-fog">Built into every project</p>
            </div>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-volt/15 px-2.5 py-1 text-xs text-volt">
              <span className="size-1.5 rounded-full bg-volt" /> Active
            </span>
          </div>
          <p className="mt-4 text-sm text-snow/70">Chat with the editor, tap quick fixes and see every version. Nothing to set up.</p>
        </div>
        <div className="rounded-[24px] border border-volt/25 bg-[linear-gradient(160deg,rgb(190_206_22/0.08),transparent_60%)] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-night-4">
              <IconTerminal className="size-5 text-volt" />
            </span>
            <div>
              <p className="font-medium">Your own AI · MCP</p>
              <p className="text-xs text-fog">Claude, Cursor, ChatGPT and more</p>
            </div>
            <span className="ml-auto rounded-full border border-edge-2 px-2.5 py-1 text-xs text-snow/70">{keys?.length ? `${keys.length} key${keys.length > 1 ? "s" : ""}` : "Not connected"}</span>
          </div>
          <p className="mt-4 text-sm text-snow/70">Ask your assistant to make or change videos and it drives Volt for you. Videos count against your plan as usual.</p>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">1 · Create an API key</h2>
        <div className="mt-4 rounded-[22px] border border-edge bg-night-2 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-edge-2 bg-night-3 px-3">
              <IconKey className="size-4 text-fog" />
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Key name" className="flex-1 bg-transparent text-sm outline-none" />
            </div>
            <Button onClick={create} disabled={creating || !name.trim()}>
              {creating && <Spinner />} Create key
            </Button>
          </div>
          {fresh && (
            <div className="mt-4 rounded-xl border border-volt/40 bg-volt/[0.07] p-4">
              <p className="text-sm font-medium text-volt">Copy your key now — it won&apos;t be shown again.</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-lg bg-black/50 px-3 py-2 font-mono text-[12px] text-snow">{fresh}</code>
                <Copy text={fresh} />
              </div>
            </div>
          )}
          {error && <p className="mt-3 text-sm text-[#ff8a8e]">{error}</p>}
          <div className="mt-5 divide-y divide-edge">
            {keys === null ? (
              <p className="py-3 text-sm text-fog">Loading…</p>
            ) : keys.length === 0 ? (
              <p className="py-3 text-sm text-fog">No keys yet.</p>
            ) : (
              keys.map((k) => (
                <div key={k.id} className="flex items-center gap-3 py-3 text-sm">
                  <IconKey className="size-4 text-fog" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{k.name}</p>
                    <p className="font-mono text-[11px] text-fog">
                      {k.prefix}… · {k.lastUsedAt ? `used ${new Date(k.lastUsedAt).toLocaleString()}` : "never used"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Revoke “${k.name}”? Connected assistants using it will stop working.`)) return;
                      await api(`/api/keys/${k.id}`, { method: "DELETE" });
                      await load();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-fog hover:bg-white/5 hover:text-[#ff8a8e]"
                  >
                    <IconTrash className="size-3.5" /> Revoke
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">2 · Connect your assistant</h2>
        <div className="no-scrollbar mt-4 flex gap-1 overflow-x-auto">
          {CLIENTS.map((c) => (
            <button key={c.id} type="button" onClick={() => setClient(c.id)} className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-sm transition", client === c.id ? "bg-snow text-ink" : "text-snow/70 hover:bg-white/5 hover:text-snow")}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-4 rounded-[22px] border border-edge bg-night-2 p-5">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-snow/80">
            {s.steps.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          {s.code && <Code>{s.code}</Code>}
          {s.note && <p className="rounded-xl bg-night-3 px-3 py-2 text-xs text-fog">{s.note}</p>}
          {!fresh && <p className="text-xs text-fog">Create a key above and it&apos;s filled in automatically.</p>}
          {localhost && client !== "chatgpt" && <p className="text-xs text-fog">This is your local development address — after deploying, the snippets use your real domain.</p>}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">3 · Add the agent skill (optional)</h2>
        <div className="mt-4 rounded-[20px] border border-edge bg-night-2 p-5">
          <p className="text-sm text-snow/80">
            A ready-made <span className="font-mono text-volt">SKILL.md</span> that teaches Claude Code, Codex and Cursor how to edit with Volt: uploads, styles, the 12 caption fonts, enhance mode and follow-up changes. Your AI picks it up
            automatically when you ask for a video.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a href="/skills/volt/SKILL.md" download className="inline-flex h-10 items-center gap-2 rounded-xl bg-volt px-4 text-sm font-semibold text-ink shadow-[0_3px_0_#7c870a]">
              Download SKILL.md
            </a>
            <span className="text-xs text-fog">Claude Code: save to ~/.claude/skills/volt/SKILL.md · Codex: add to your skills folder or AGENTS.md · Cursor: add as a project rule</span>
          </div>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">What your AI can do</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {TOOLS.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-edge bg-night-2 px-4 py-3">
              <p className="font-mono text-[12px] text-volt">{t}</p>
              <p className="mt-0.5 text-sm text-snow/75">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
