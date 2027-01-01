# SecuryBlack Install Worker

Cloudflare Worker behind `install.securyblack.com`. One address for the installer of every SecuryBlack agent:

| Agent | Linux | Windows (PowerShell as Administrator) |
|---|---|---|
| Nexus Agent | `/linux` or `/nexus` | `/windows` or `/nexus` |
| OxiPulse | `/oxipulse` | `/oxipulse` |
| FerroSentry | `/ferrosentry` | `/ferrosentry` |
| CromoForge | `/cromoforge` | `/cromoforge` |
| CupraFlow | `/cupraflow` | `/cupraflow` |
| TitanVault | `/titanvault` | `/titanvault` |

- **Linux:** `curl -fsSL https://install.securyblack.com/oxipulse | sudo bash -s -- --endpoint http://collector:4317`
- **Windows:** `& ([scriptblock]::Create((irm https://install.securyblack.com/oxipulse))) -Endpoint "http://collector:4317"`

The system is picked by User-Agent. Add `/linux` or `/windows` to choose it (`/oxipulse/windows`). The SecuryBlack panel uses `/linux` and `/windows` with your server token filled in. Any other path is a 404, never another agent's installer.

The scripts are fetched from `scripts/` in the default branch of each agent's repository, so a push there changes what is served within a minute. Each served script is counted in the Workers Analytics Engine dataset of its agent (script, client type, country and host; no IP or identifiers).

## Development

- `npm test`: paths and counters.
- `npm run dev`: the Worker on your machine.
- The `Test` workflow installs every agent for real on clean Linux and Windows machines.

A merge to `main` deploys it.

## License

Apache-2.0 License.
