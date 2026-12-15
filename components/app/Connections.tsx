"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client-api";
import { IconCheck, IconCopy, IconDownload, IconKey, IconTrash } from "../icons";
import { Button, PageHeader, Spinner, buttonClass, cx } from "../ui";
import { APP_LOGOS, type AppLogo } from "../marketing/app-logos";
import { openPaywall } from "./Paywall";

interface Key {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

type SkillId = "claude" | "claude-code" | "cursor" | "codex";
interface App {
  id: string;
  label: string;
  logo: AppLogo;
  /** What the code box holds: a file name, or where it goes. */
  file: string;
  how: string;
  code: (endpoint: string, key: string) => string;
  /** Connects from the vendor's cloud: needs the public https address, and the key rides in the URL. */
  cloud?: boolean;
  skill?: { id: SkillId; file: string; how: string };
  /**
   * The app signs in to KivoEdit itself (OAuth: it finds the sign-in from the address, the person presses Allow), so
   * no key is needed; the key setup above stays as the fallback.
   */
  signIn?: { file: string; how: string; code: (endpoint: string) => string };
}

const json = (v: unknown) => JSON.stringify(v, null, 2);
const bearer = (k: string) => ({ Authorization: `Bearer ${k}` });

/** Same list, same order as "Works with" on the landing page. */
const APPS: App[] = [
  {
    id: "claude-code",
    logo: "claude",
    label: "Claude Code",
    file: "Terminal",
    how: "Run this in your terminal, then start Claude Code.",
    code: (e, k) => `claude mcp add --transport http kivoedit ${e} --header "Authorization: Bearer ${k}"`,
    skill: { id: "claude-code", file: "SKILL.md", how: "Save it as ~/.claude/skills/kivoedit-video-editor/SKILL.md" },
    signIn: {
      file: "Terminal",
      how: "Run this in your terminal, start Claude Code and type /mcp. Pick kivoedit, sign in to KivoEdit and press Allow. No key needed.",
      code: (e) => `claude mcp add --transport http kivoedit ${e}`,
    },
  },
  {
    id: "claude",
    logo: "claude",
    label: "Claude",
    file: "Connector URL",
    how: "In Claude (web or desktop): Settings → Connectors → Add custom connector. Name it KivoEdit and paste this URL.",
    code: (e, k) => `${e}?key=${k}`,
    cloud: true,
    skill: { id: "claude", file: "kivoedit-video-editor.zip", how: "Upload it in Settings → Capabilities → Skills" },
    signIn: {
      file: "Connector URL",
      how: "In Claude (web or desktop): Settings → Connectors → Add custom connector. Name it KivoEdit, paste this URL and press Connect. Claude sends you to KivoEdit: sign in and press Allow. No key needed.",
      code: (e) => e,
    },
  },
  {
    id: "chatgpt",
    logo: "openai",
    label: "ChatGPT",
    file: "App URL",
    how: "Turn on Developer mode (Settings → Apps → Advanced), then create an app with this URL and no authentication.",
    code: (e, k) => `${e}?key=${k}`,
    cloud: true,
    signIn: {
      file: "App URL",
      how: "Turn on Developer mode (Settings → Apps → Advanced), then create an app with this URL and OAuth as the authentication. ChatGPT sends you to KivoEdit: sign in and press Allow. No key needed.",
      code: (e) => e,
    },
  },
  {
    id: "perplexity",
    logo: "perplexity",
    label: "Perplexity",
    file: "Connector URL",
    how: "In Perplexity (Pro or Max plan): Settings → Connectors → add a custom connector and choose Remote. Name it KivoEdit, paste this URL and set authentication to None.",
    code: (e, k) => `${e}?key=${k}`,
    cloud: true,
    signIn: {
      file: "Connector URL",
      how: "In Perplexity (Pro or Max plan): Settings → Connectors → add a custom connector and choose Remote. Name it KivoEdit, paste this URL and choose OAuth. Perplexity sends you to KivoEdit: sign in and press Allow. No key needed.",
      code: (e) => e,
    },
  },
  {
    id: "cursor",
    logo: "cursor",
    label: "Cursor",
    file: "~/.cursor/mcp.json",
    how: "Paste this into ~/.cursor/mcp.json (or Settings → MCP → Add new server) and save.",
    code: (e, k) => json({ mcpServers: { kivoedit: { url: e, headers: bearer(k) } } }),
    skill: { id: "cursor", file: "kivoedit.mdc", how: "Save it as .cursor/rules/kivoedit.mdc in your project" },
  },
  {
    id: "vscode",
    logo: "copilot",
    label: "VS Code",
    file: "mcp.json",
    how: "Run “MCP: Open User Configuration” from the Command Palette, paste this and save. Then use Copilot in Agent mode.",
    code: (e, k) => json({ servers: { kivoedit: { type: "http", url: e, headers: bearer(k) } } }),
  },
  {
    id: "windsurf",
    logo: "windsurf",
    label: "Windsurf",
    file: "mcp_config.json",
    how: "Paste this into ~/.codeium/windsurf/mcp_config.json (Cascade → MCP servers → View raw config), then refresh.",
    code: (e, k) => json({ mcpServers: { kivoedit: { serverUrl: e, headers: bearer(k) } } }),
  },
  {
    id: "codex",
    logo: "openai",
    label: "Codex",
    file: "~/.codex/config.toml",
    how: "Add this to ~/.codex/config.toml, then restart Codex (CLI or IDE extension).",
    code: (e, k) => `[mcp_servers.kivoedit]\nurl = "${e}"\nhttp_headers = { "Authorization" = "Bearer ${k}" }`,
    skill: { id: "codex", file: "AGENTS.md", how: "Paste it into AGENTS.md (your project, or ~/.codex/AGENTS.md)" },
  },
  {
    id: "gemini",
    logo: "gemini",
    label: "Gemini CLI",
    file: "Terminal",
    how: "Run this in your terminal, then start Gemini CLI.",
    code: (e, k) => `gemini mcp add --scope user --transport http kivoedit ${e} --header "Authorization: Bearer ${k}"`,
  },
  {
    id: "other",
    logo: "mcp",
    label: "Other",
    file: "Streamable HTTP",
    how: "Any app that supports remote MCP servers (Streamable HTTP):",
    code: (e, k) => `URL     ${e}\nHeader  Authorization: Bearer ${k}`,
  },
];

const PROMPTS = [
  "Use KivoEdit to turn these clips into a 30-second reel with the Headline look: <links>",
  "Tighten the pauses, cut the ums, then check the frames before you send it",
  "Cut 12 to 15 seconds and put a number card on the price",
];

const TOOLS: Array<[string, string]> = [
  ["kivoedit_create_video", "Make a video from Drive, Dropbox or video links"],
  ["kivoedit_upload_files", "Upload files from your computer"],
  ["kivoedit_start_video", "Start editing uploaded files"],
  ["kivoedit_get_video", "Check progress, get the download link"],
  ["kivoedit_get_frames", "Look at frames of the video to check its work"],
  ["kivoedit_get_transcript", "Read what's said, with times, pauses and ums"],
  ["kivoedit_get_timeline", "Read the exact edit: shots, graphics, captions"],
  ["kivoedit_edit_timeline", "Cut or keep parts, tighten pauses, edit shots, captions, graphics and music (free)"],
  ["kivoedit_restyle", "Switch the look, style, length, captions or music"],
  ["kivoedit_edit_video", "Change a video in plain words"],
  ["kivoedit_list_styles", "See styles, looks, templates and graphics"],
  ["kivoedit_list_skills", "See the 9 styles, each with its own AI skill"],
  ["kivoedit_list_videos", "List your recent videos"],
];

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (s < 60) return "just now";
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  return rtf.format(-Math.round(s / 86400), "day");
}

function Copy({ text, className }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={cx(
        "ke-hit relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold transition active:scale-[0.97]",
        done ? "border-volt bg-[var(--ke-wash)] text-volt" : "border-edge-2 bg-white text-snow hover:bg-surface",
        className,
      )}
    >
      {done ? <IconCheck className="size-3.5" strokeWidth={2.6} /> : <IconCopy className="size-3.5" />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Code({ children, label }: { children: string; label: string }) {
  return (
    <div className="ke-code mt-3">
      <div className="flex items-center justify-between gap-3 border-b border-edge bg-white py-1.5 pl-4 pr-1.5">
        <span className="flex min-w-0 items-center gap-2 truncate font-mono text-[11.5px] text-faint">
          <span aria-hidden className="flex gap-1">
            <span className="size-2 rounded-full bg-edge-2" />
            <span className="size-2 rounded-full bg-edge-2" />
            <span className="size-2 rounded-full bg-edge-2" />
          </span>
          {label}
        </span>
        <Copy text={children} />
      </div>
      <pre className="scroll-thin overflow-x-auto whitespace-pre-wrap p-4 font-mono text-[12.5px] leading-relaxed text-snow [overflow-wrap:anywhere]">{children}</pre>
    </div>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <li className="group relative grid grid-cols-[32px_minmax(0,1fr)] gap-x-4 pb-9 last:pb-0">
      <span aria-hidden className="absolute bottom-1 left-[15px] top-10 border-l-2 border-dashed border-edge-2 group-last:hidden" />
      <span className="flex size-8 items-center justify-center rounded-full bg-volt text-[13px] font-bold text-white shadow-[0_6px_14px_-6px_rgb(52_97_209/0.7)]">{n}</span>
      <div className="pt-0.5">
        <h2 className="ke-h2 text-[19px]">{title}</h2>
        {hint && <p className="mt-1 text-[14px] leading-relaxed text-fog">{hint}</p>}
        <div className="mt-3.5">{children}</div>
      </div>
    </li>
  );
}

function Status({ keys }: { keys: Key[] | null }) {
  if (!keys) return null;
  const live = keys.some((k) => k.lastUsedAt);
  const [cls, text] = live ? ["ke-pill-blue", "Connected"] : keys.length ? ["ke-pill-quiet text-snow", "Waiting for your AI"] : ["ke-pill-quiet", "Not connected"];
  return (
    <span role="status" className={cx("ke-pill h-9 px-3.5 text-[13px]", cls)}>
      <span aria-hidden className={cx("size-2 rounded-full", live ? "bg-volt" : keys.length ? "ke-live-dot bg-fog text-fog" : "bg-edge-2")} /> {text}
    </span>
  );
}

function SkillRow({ skill, plan }: { skill: NonNullable<App["skill"]>; plan: string | null }) {
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-[18px] border border-edge bg-white p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-snow">
          Optional: the KivoEdit skill <span className="font-mono text-[12px] font-normal text-faint">{skill.file}</span>
        </p>
        <p className="mt-0.5 text-[12.5px] text-fog">Teaches your AI KivoEdit&apos;s styles, caption fonts and exact edits. {skill.how}.</p>
      </div>
      {plan === null ? (
        <span className="ke-skel h-10 w-32 rounded-[12px]" />
      ) : plan === "free" ? (
        <button type="button" onClick={() => openPaywall({ reason: "plan", message: "Agent skills come with every plan and the $1 trial." })} className={buttonClass("outline", "sm")}>
          Unlock with the $1 trial
        </button>
      ) : (
        <a href={`/api/skills/${skill.id}`} download className={buttonClass("volt", "sm")}>
          <IconDownload className="size-4" /> Download
        </a>
      )}
    </div>
  );
}

export function Connections({ endpoint }: { endpoint: string }) {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [name, setName] = useState("My AI assistant");
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [appId, setAppId] = useState("claude-code");
  const [plan, setPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api<{ keys: Key[] }>("/api/keys")
      .then((r) => setKeys(r.keys))
      .catch(() => setKeys([]));
  useEffect(() => {
    void load();
    api<{ plan: { id: string } }>("/api/me")
      .then((m) => setPlan(m.plan.id))
      .catch(() => setPlan("free"));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const r = await api<{ key: string }>("/api/keys", { body: { name: name.trim() } });
      setFresh(r.key);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the key.");
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (k: Key) => {
    if (!confirm(`Revoke “${k.name}”? Apps using this key will stop working.`)) return;
    await api(`/api/keys/${k.id}`, { method: "DELETE" });
    await load();
  };

  const app = APPS.find((a) => a.id === appId) ?? (APPS[0] as App);
  const localhost = /localhost|127\.0\.0\.1/.test(endpoint);
  /** The key setup for the selected app: the whole step for key-only apps, the fallback for apps that sign in. */
  const keySetup = (cloudNote: boolean) => (
    <>
      <p className="text-[14px] leading-relaxed text-snow/85">{app.how}</p>
      <Code label={app.file}>{app.code(endpoint, fresh ?? "kv_sk_YOUR_KEY")}</Code>
      <div className="mt-2 space-y-1 text-[12.5px] text-fog">
        {!fresh && (
          <p>
            <a href="#keys" className="font-semibold text-volt underline decoration-[var(--ke-line)] underline-offset-2 hover:decoration-volt">
              Create a key below
            </a>{" "}
            and it fills in here.
          </p>
        )}
        {app.cloud && <p>The key is part of this URL, so keep it private like a password.</p>}
        {cloudNote && app.cloud && localhost && <p>{app.label} connects from the cloud, so this works once KivoEdit is live on https (not on localhost).</p>}
      </div>
    </>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader
        title="Connect your AI"
        sub="Let Claude, ChatGPT, Cursor or any MCP app make and change your videos. Same editor, same plan: each video counts as usual."
        actions={<Status keys={keys} />}
      />

      <ol className="ke-card mt-8 p-5 sm:p-7">
        <Step n={1} title="Add KivoEdit to your app" hint="Claude, ChatGPT, Perplexity and Claude Code sign in to KivoEdit: no key needed. The others use a key.">
          <div role="tablist" aria-label="Your AI app" className="flex flex-wrap gap-1.5">
            {APPS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={a.id === app.id}
                onClick={() => setAppId(a.id)}
                className="ke-chip h-9 px-3.5 text-[13px]"
              >
                <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 shrink-0" fill="currentColor">
                  <path d={APP_LOGOS[a.logo]} />
                </svg>
                {a.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={app.label} className="mt-5">
            {app.signIn ? (
              <>
                <p className="text-[14px] leading-relaxed text-snow/85">{app.signIn.how}</p>
                <Code label={app.signIn.file}>{app.signIn.code(endpoint)}</Code>
                {app.cloud && localhost && <p className="mt-2 text-[12.5px] text-fog">{app.label} connects from the cloud, so this works once KivoEdit is live on https (not on localhost).</p>}
                <details open={fresh ? true : undefined} className="group mt-4 rounded-[18px] border border-edge bg-white px-4 py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[13.5px] font-semibold text-snow [&::-webkit-details-marker]:hidden">
                    Or use an API key
                    <svg viewBox="0 0 16 16" className="size-3.5 text-faint transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <path d="m4 6 4 4 4-4" />
                    </svg>
                  </summary>
                  <div className="pb-3 pt-1">{keySetup(false)}</div>
                </details>
              </>
            ) : (
              keySetup(true)
            )}
            {app.skill && <SkillRow skill={app.skill} plan={plan} />}
          </div>
        </Step>

        <Step n={2} title="Ask for a video" hint="Your AI edits it in KivoEdit and sends you the link. It shows up in Projects too.">
          <ul className="flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <li key={p} className="ke-bubble ke-bubble-kivo py-2 text-[13.5px]">
                “{p}”
              </li>
            ))}
          </ul>
        </Step>
      </ol>

      <section id="keys" aria-labelledby="keys-h" className="ke-card mt-6 scroll-mt-24 p-5 sm:p-7">
        <h2 id="keys-h" className="ke-h2">
          API keys and connected apps
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">An app that signs in gets its own key, named after it. Create one yourself for apps that don&apos;t sign in. Revoke any key to disconnect its app.</p>
        <form onSubmit={create} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label className="ke-field flex min-w-0 items-center gap-2 px-3 sm:flex-1">
            <IconKey className="size-4 shrink-0 text-faint" />
            <span className="sr-only">Key name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="min-w-0 flex-1 bg-transparent text-sm text-snow outline-none" />
          </label>
          <Button type="submit" disabled={creating || !name.trim()}>
            {creating && <Spinner />} Create key
          </Button>
        </form>
        {fresh && (
          <div role="status" className="ke-rise mt-3 rounded-[18px] border border-[var(--ke-line)] bg-[var(--ke-wash)] p-3.5">
            <p className="text-[13.5px] font-semibold text-snow">Copy it now. You won&apos;t see it again, and it&apos;s already filled in above.</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-[10px] border border-edge bg-white px-3 py-2 font-mono text-[12px] text-snow">{fresh}</code>
              <Copy text={fresh} />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-[#b91c1c]">
            {error}
          </p>
        )}
        {keys && keys.length > 0 && (
          <ul className="mt-4 divide-y divide-edge overflow-hidden rounded-[18px] border border-edge bg-white">
            {keys.map((k) => (
              <li key={k.id} className="flex items-center gap-3 px-4 py-3">
                <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-[10px]", k.lastUsedAt ? "bg-[var(--ke-wash-2)] text-volt" : "bg-surface text-faint")}>
                  <IconKey className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-snow">{k.name}</p>
                  <p className="font-mono text-[11px] text-faint">
                    {k.prefix}… · {k.lastUsedAt ? `used ${ago(k.lastUsedAt)}` : "not used yet"}
                  </p>
                </div>
                <button type="button" onClick={() => revoke(k)} className="inline-flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-medium text-fog transition hover:bg-danger/[0.06] hover:text-[#b91c1c]">
                  <IconTrash className="size-3.5" /> Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="tools-h" className="ke-card mt-6 p-5 sm:p-7">
        <h2 id="tools-h" className="ke-h2">
          What your AI can do
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">A plain edit takes a few minutes; a designed look often 5 to 15 for a 30-second video. Your AI checks back on its own and looks at the result before handing it to you.</p>
        <dl className="mt-4 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
          {TOOLS.map(([t, d]) => (
            <div key={t} className="border-l-2 border-[var(--ke-line)] pl-3">
              <dt className="font-mono text-[12px] font-medium text-snow">{t}</dt>
              <dd className="text-[13px] text-fog">{d}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
