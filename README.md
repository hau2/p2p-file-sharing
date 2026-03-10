# Drop - P2P File Sharing

A peer-to-peer file sharing web app. Send files directly between devices using WebRTC — no server upload required. Just scan a QR code or share a link.

## Features

- **Peer-to-peer transfer** — files go directly between browsers via WebRTC, never uploaded to a server
- **QR code scanning** — receiver scans a QR code to connect instantly
- **Share link** — copy a link as an alternative to QR scanning
- **Multi-file support** — send multiple files in a single transfer
- **File preview** — receiver sees file names and sizes before accepting
- **Real-time progress** — per-file and overall transfer progress with speed indicator
- **Cross-platform** — works on desktop and mobile browsers

## Tech Stack

- React 19 + TypeScript
- Vite 7
- TailwindCSS 4
- PeerJS (WebRTC)
- React Router (hash-based routing)
- Vitest + React Testing Library

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Install

```bash
git clone https://github.com/hau2/p2p-file-sharing.git
cd p2p-file-sharing
npm install
```

### Development

```bash
npm run dev
```

Opens at `http://localhost:5173`

### Run Tests

```bash
npm test
```

### Build

```bash
npm run build
```

Output goes to `dist/`.

## Deployment

### GitHub Pages

The repo includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that auto-deploys on push to `master`.

1. Go to your repo **Settings > Pages**
2. Set **Source** to **GitHub Actions**
3. Push to `master` — the site deploys automatically

The `base` in `vite.config.ts` is set to `/p2p-file-sharing/` for GitHub Pages. Update this if your repo name differs.

### Vercel

1. Import the repo on [Vercel](https://vercel.com)
2. Set `base: '/'` in `vite.config.ts` (or remove the `base` line)
3. Deploy — Vercel auto-detects Vite

### Other Platforms

Build with `npm run build` and serve the `dist/` folder as a static site. Set the `base` in `vite.config.ts` to match your deployment path.

## How It Works

1. **Sender** opens the app and gets a unique peer ID
2. A QR code and share link are generated for that peer ID
3. **Receiver** scans the QR code or opens the link
4. A direct WebRTC connection is established via PeerJS
5. Sender selects files and initiates the transfer
6. Receiver previews and accepts the files
7. Files transfer directly between browsers in chunks

## Author

**Le Cong Hau** — [leconghau095@gmail.com](mailto:leconghau095@gmail.com)

## License

MIT
