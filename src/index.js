/**
 * SecuryBlack install Worker: one address for every agent.
 *
 *   install.securyblack.com/<agent>            script picked by User-Agent
 *   install.securyblack.com/<agent>/linux      always install.sh
 *   install.securyblack.com/<agent>/windows    always install.ps1
 *
 * Without an agent (/, /linux, /windows) it serves Nexus Agent: the panel and
 * the guides use those addresses.
 */

// Path name → GitHub repository and install counter binding.
const AGENTS = {
  nexus: { repo: "nexus-agent", counter: "INSTALLS" },
  oxipulse: { repo: "oxi-pulse", counter: "INSTALLS_OXIPULSE" },
  ferrosentry: { repo: "ferro-sentry", counter: "INSTALLS_FERROSENTRY" },
  cromoforge: { repo: "cromo-forge", counter: "INSTALLS_CROMOFORGE" },
  cupraflow: { repo: "cupra-flow", counter: "INSTALLS_CUPRAFLOW" },
  titanvault: { repo: "titan-vault", counter: "INSTALLS_TITANVAULT" },
};

const SCRIPTS = {
  linux: "install.sh",
  "install.sh": "install.sh",
  windows: "install.ps1",
  "install.ps1": "install.ps1",
};

// Returns { agent, scriptFile }, or null if the path is not one we serve.
// Unknown paths must never fall back to an agent: the output runs as root.
export function resolve(pathname, userAgent) {
  const parts = pathname.toLowerCase().split("/").filter(Boolean);
  const agent = Object.hasOwn(AGENTS, parts[0] ?? "") ? parts.shift() : "nexus";
  const system = parts.shift();
  if (parts.length > 0) return null;
  if (system === undefined) {
    return { agent, scriptFile: /PowerShell/i.test(userAgent) ? "install.ps1" : "install.sh" };
  }
  return Object.hasOwn(SCRIPTS, system) ? { agent, scriptFile: SCRIPTS[system] } : null;
}

// Install counter: one data point per script served, without IP or identifiers.
// Browsers are people reading the script; curl/wget/PowerShell are installs.
// The host tells these apart from the old install.<agent>.dev Workers, which
// write to the same datasets.
function countInstall(env, req, agent, scriptFile, host) {
  try {
    const ua = req.headers.get("User-Agent") ?? "";
    const client = /PowerShell/i.test(ua) ? "powershell"
      : /^curl\//i.test(ua) ? "curl"
      : /^Wget\//i.test(ua) ? "wget"
      : /Mozilla/i.test(ua) ? "browser"
      : "other";
    env[AGENTS[agent].counter]?.writeDataPoint({
      indexes: [scriptFile],
      blobs: [scriptFile, client, req.cf?.country ?? "", host],
      doubles: [1],
    });
  } catch {
    // Counting must never break the installer.
  }
}

// Errors are comments in both bash and PowerShell, in case someone pipes them
// to a shell without `curl -f`.
function errorResponse(status, message) {
  return new Response(`# Error: ${message}\n`, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(req, env) {
    try {
      const url = new URL(req.url);
      const target = resolve(url.pathname, req.headers.get("User-Agent") ?? "");
      if (!target) {
        return errorResponse(404, `unknown installer. Available: ${Object.keys(AGENTS).join(", ")}`);
      }

      const { agent, scriptFile } = target;
      // HEAD is the default branch: main in some repositories, master in others.
      const res = await fetch(
        `https://raw.githubusercontent.com/securyblack/${AGENTS[agent].repo}/HEAD/scripts/${scriptFile}`,
        { headers: { "User-Agent": "SecuryBlack-Installer-Worker" }, cf: { cacheTtl: 60 } },
      );
      if (!res.ok) return errorResponse(502, "could not fetch the install script from GitHub");

      const scriptText = await res.text();
      countInstall(env, req, agent, scriptFile, url.hostname);

      // Served verbatim: anything prepended would push `param(...)` off the first
      // statement and break `[scriptblock]::Create(...)`. Each install.ps1 sets TLS itself.
      return new Response(scriptText, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=60, s-maxage=60",
          "Vary": "User-Agent",
          "Access-Control-Allow-Origin": "*",
        },
      });
    } catch {
      return errorResponse(500, "internal installer error");
    }
  },
};
