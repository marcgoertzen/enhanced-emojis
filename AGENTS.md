# AGENTS.md

# Enhanced Emojis

Enhanced Emojis is a Mattermost WebApp plugin that improves the display of custom and standard emojis.

The primary goal is to enhance readability while keeping the implementation lightweight, maintainable, and compatible with future Mattermost releases.

---

# Project Structure

This repository contains a Mattermost plugin.

- `plugin.json` – Mattermost plugin manifest
- `webapp/` – TypeScript implementation of the WebApp plugin
- `webapp/src/` – plugin source code
- `webapp/src/styles.css` – CSS customizations
- `assets/` – plugin assets (icon, images)
- `server/` – minimal Go server exposing administrator configuration through `/config`

The WebApp handles emoji rendering and user settings. The Go server supplies administrator configuration to the WebApp.

Do not introduce additional server-side functionality unless explicitly requested.

---

# Project Goals

The current implementation sizes custom and standard emojis in posts and reactions, with administrator feature gates and
per-user settings. Current development priorities are:

1. Functional correctness
2. Stability and lifecycle cleanup
3. Verified Mattermost compatibility
4. Performance
5. Security
6. Automated testing
7. Documentation and Marketplace readiness

These are areas for ongoing review and improvement, not claims that the corresponding audits are complete.
The manifest declares Mattermost `10.0.0` as the minimum server version; supported versions still need verification.
Emoji Picker enhancements are possible future work and are outside the current implementation and planned v1.0.0 scope.

Always prefer small, incremental improvements.

---

# Programming Principles

## KISS

- Prefer simple solutions.
- Avoid unnecessary abstractions.
- Choose readability over clever implementations.

## DRY

- Avoid duplicate logic.
- Reuse existing helper functions.
- Keep a single source of truth.

## Clean Code

- Small functions
- Meaningful names
- Single responsibility
- Minimize dependencies
- Prefer composition over inheritance

---

# Mattermost Plugin Guidelines

- Keep rendering and user settings in the WebApp.
- Keep the Go server limited to configuration delivery unless additional server-side functionality is explicitly requested.
- Use the Mattermost Plugin API whenever possible.
- Avoid monkey patches.
- Avoid modifying Mattermost internals.
- Keep the plugin lightweight.

---

# TypeScript Guidelines

- Use strict TypeScript.
- Prefer `const` over `let`.
- Avoid `any`.
- Prefer interfaces where appropriate.
- Use explicit return types for exported functions.
- Prefer early returns over nested conditions.
- Keep files focused on a single responsibility.

---

# CSS Guidelines

This plugin is primarily a UI enhancement.

Therefore:

- Prefer CSS over JavaScript whenever possible.
- Only manipulate the DOM if CSS alone is insufficient.
- Keep selectors as specific as necessary.
- Avoid overly complex selectors.
- Minimize usage of `!important`.
- Do not style unrelated Mattermost components.

Group styles by feature.

Example:

- Posts
- Reactions

---

# Feature Development

Implement features independently.

For changes to existing features, address the relevant correctness, lifecycle, compatibility, performance, security,
testing, or documentation issue. Treat Emoji Picker enhancements as separate future work.

Every feature should be functional before starting the next one.

---

# Dependencies

Before adding any dependency:

- Verify that it is actually needed.
- Prefer built-in browser APIs.
- Prefer existing Mattermost APIs.
- Ask before introducing large third-party libraries.

---

# Build & Testing

Before considering a task complete:

- Build the WebApp plugin.
- Fix TypeScript errors.
- Fix ESLint issues.
- Ensure the plugin loads successfully in Mattermost.

Do not ignore compiler warnings without justification.

---

# Instructions for Coding Agents

Before implementing changes:

- Briefly explain the intended approach.
- Prefer minimal changes.
- Do not refactor unrelated code.
- Do not rename files unless necessary.
- Preserve existing project structure.
- Keep commits logically separated.

When implementing:

- Keep code easy to understand.
- Add comments only when they improve understanding.
- Do not over-engineer solutions.

When uncertain:

Choose the simplest implementation that satisfies the requirements.

---

# Preferred Workflow

For every new feature:

1. Understand the requirement.
2. Explain the implementation plan.
3. Implement the smallest working solution.
4. Verify functionality.
5. Refactor only if it improves readability.
6. Stop and wait for feedback before implementing additional features.

Never implement multiple unrelated features in a single change.

---

# Current Scope

Current implementation:

- Custom and standard emojis in standalone and inline posts and reactions
- Six independent user size preferences and a user master toggle
- Four administrator emoji feature gates and Developer Mode
- English and German WebApp user settings

Current development scope includes focused fixes and verification for these features and Marketplace readiness.

Currently out of scope:

- Emoji Picker enhancements for v1.0.0
- Server-side business logic
- Database storage
- External services
- Analytics
- Telemetry

Only implement out-of-scope features if explicitly requested.
