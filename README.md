# Konek-replit

Proyek workspace Node.js dengan monorepo structure menggunakan pnpm. Aplikasi ini terdiri dari API Server dengan Express, database PostgreSQL, dan TypeScript untuk type safety.

## 🚀 Quick Start

### Prerequisites
- Node.js 24+
- pnpm
- PostgreSQL database

### Installation

```bash
# Install dependencies
pnpm install

# Setup environment
# Buat file .env dan set DATABASE_URL
export DATABASE_URL="postgresql://user:password@localhost:5432/dbname"
```

## 📋 Run & Operate

- `pnpm --filter @workspace/api-server run dev` — jalankan API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks dan Zod schemas dari OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## 🛠 Tech Stack

- **Runtime**: Node.js 24, TypeScript 5.9
- **Package Manager**: pnpm workspaces
- **API**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (v4), drizzle-zod
- **API Codegen**: Orval (dari OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Code Quality**: Prettier, TypeScript type checking

## 📁 Project Structure

```
Konek-replit/
├── artifacts/           # Aplikasi dan service
│   ├── api-server/     # Express API server
│   ├── api-spec/       # OpenAPI specification
│   └── db/             # Database schema & migrations
├── lib/                # Shared libraries
├── scripts/            # Utility scripts
├── package.json        # Root workspace config
└── tsconfig.json       # TypeScript configuration
```

## 🔧 Environment Variables

```
DATABASE_URL=postgresql://user:password@localhost:5432/database_name
NODE_ENV=development
```

## 📝 Development

### Type Checking
```bash
pnpm run typecheck
```

### Build
```bash
pnpm run build
```

### Development Mode
```bash
pnpm --filter @workspace/api-server run dev
```

## 🤝 Contributing

1. Buat branch untuk fitur baru: `git checkout -b feature/nama-fitur`
2. Commit changes: `git commit -m "Add: deskripsi perubahan"`
3. Push ke branch: `git push origin feature/nama-fitur`
4. Buat Pull Request

## 📄 License

MIT

## 📞 Contact

Dibuat oleh: infonotifikasitransaksi-lab

---

**Last Updated**: 2026-06-23
