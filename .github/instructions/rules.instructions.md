---
applyTo: "**"
---

## Project Info

**Frontend**

- Next.js 16
- shadcn UI

**Database**

- PostgreSQL via Supabase

## General Guidelines

- Keep code clean and lightly documented with minimal comments.
- Do not generate markdown summary files of any changes.
- Do not use emojis or em dashes.
- Follow existing conventions and patterns in the codebase.
- Do not reimplement components or utilities that already exist.
- Match the existing app theme and styling when adding new pages.

## Frontend Standards

- Prefer shadcn UI for all frontend components.
- Use the shadcn MCP server to discover required components.
- Follow the established layout, spacing, and styling patterns.

### Data Flow Architecture

Always follow this structure:

UI Component
→ TanStack Query (useQuery / useMutation)
→ Server Action
→ Python Backend

- Do not call the backend directly from client components.
- Wrap all Server Actions with TanStack Query.
- Surface isPending, isError, and onSuccess states in the UI.

## Server Actions

- Server Actions act as the transport layer.
- Always retrieve the current Supabase session.
- Extract the access_token.
- Forward the token to the Python backend using:

Authorization: Bearer <access_token>

- Never skip token forwarding.

## Database Rules

- Unless adding new tables for completely new features, never create a new migration file.
- Always modify existing migration files instead.

## Tooling Requirements

- Use the context7 MCP server for every library interaction, frontend and backend.
- Use the shadcn MCP server for UI component discovery.
