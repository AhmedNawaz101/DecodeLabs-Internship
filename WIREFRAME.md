# Grayscale Wireframe: Personal Productivity Dashboard

## Mobile Layout (360px - 768px)

```
╔════════════════════════════════════╗
║       HEADER (LOGO + TITLE)        ║  ← Semantic <header>
║     "Productivity Dashboard"       ║
╠════════════════════════════════════╣
║   NAV: Home | Settings | About     ║  ← Semantic <nav>
╠════════════════════════════════════╣
║                                    ║
║  MAIN CONTENT AREA:                ║
║  ┌────────────────────────────┐    ║  ← Semantic <main>
║  │  [Add New Task Input]      │    ║
║  │  [   + Add Task Button  ]  │    ║
║  └────────────────────────────┘    ║
║                                    ║
║  ┌────────────────────────────┐    ║
║  │ ☐ Buy groceries           │    ║  ← Task list items
║  │ ☑ Complete project report │    ║
║  │ ☐ Call mom                │    ║
║  │ ☐ Fix bug in code         │    ║
║  │ ☑ Attend meeting          │    ║
║  └────────────────────────────┘    ║
║                                    ║
║  [Show All] [Completed] [Pending]  ║  ← Filter buttons
║                                    ║
╠════════════════════════════════════╣
║      FOOTER: © 2024 DecodeLabs     ║  ← Semantic <footer>
╚════════════════════════════════════╝
```

## Tablet/Desktop Layout (769px+)

```
╔════════════════════════════════════════════════════════════════════════╗
║  HEADER (LOGO + TITLE)                          NAV: Home | Settings  ║ ← <header>
║  "Productivity Dashboard"                                              ║
╠════════════════════════════════════════════════════════════════════════╣
║                                                                        ║
║  MAIN CONTENT AREA (2-Column Grid):                                   ║
║  ┌──────────────────────────────┐  ┌──────────────────────────────┐  ║
║  │ [Add New Task Input]         │  │  Summary Stats Section       │  ║
║  │ [   + Add Task Button     ]  │  │  Total: 10                   │  ║
║  │                              │  │  Completed: 6                │  ║
║  │ ☐ Buy groceries             │  │  Pending: 4                  │  ║
║  │ ☑ Complete project report   │  │                              │  ║
║  │ ☐ Call mom                  │  │  Progress Bar: ████░░        │  ║
║  │ ☐ Fix bug in code           │  │  60% Complete                │  ║
║  │ ☑ Attend meeting            │  │                              │  ║
║  │                              │  │                              │  ║
║  │ [Filter: All|Completed|...] │  │                              │  ║
║  └──────────────────────────────┘  └──────────────────────────────┘  ║
║                                                                        ║
╠════════════════════════════════════════════════════════════════════════╣
║              FOOTER: © 2024 DecodeLabs                                ║  ← <footer>
╚════════════════════════════════════════════════════════════════════════╝
```

## Key Wireframe Principles

✅ **Mobile-First:** Single column on mobile, expands to multi-column on desktop.
✅ **Clear Hierarchy:** Header → Nav → Main Content → Footer.
✅ **Whitespace:** Generous spacing to avoid cognitive overload.
✅ **Interactive Elements:** Checkboxes, input field, buttons are easily tappable.
✅ **Grayscale Success:** Works in B&W; color will only enhance.

## Color Will Be Applied:
- **Mocha Mousse (#A5856F):** Headlines, buttons (call-to-action).
- **Ethereal Blue (#A0D4E0):** Accents, hover states.
- **Moonlit Grey (#F2F0EA):** Background, light text areas.
