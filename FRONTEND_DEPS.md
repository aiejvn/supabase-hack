# Frontend dependencies (merge into root package.json)

## dependencies
- react@^18.3.1
- react-dom@^18.3.1
- d3-geo@^3.1.1
- topojson-client@^3.1.0
- world-atlas@^2.0.2

## devDependencies
- typescript@^5.6.3
- vite@^5.4.11
- @vitejs/plugin-react@^4.3.4
- @types/react@^18.3.12
- @types/react-dom@^18.3.1
- @types/d3-geo@^3.1.0
- @types/topojson-client@^3.1.5

## suggested scripts
- "dev": "vite"            (proxies /api -> http://localhost:3000, e.g. `vercel dev --listen 3000`)
- "build": "vite build"    (output: dist/)
- "typecheck": "tsc --noEmit"

Note: package.json must have "type": "module" (vite.config.ts and shared/countries.js are ESM).
