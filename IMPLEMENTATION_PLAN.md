# Agent Arcade Enhancement Implementation Plan

## Overview
This plan covers the implementation of enhanced metrics, gamification, data capture, interactive features, team dashboard, desktop widget, reports, and a new Tamagotchi arcade cabinet.

---

## Phase 1: Data Infrastructure (Foundation)

### 1.1 Enhanced Transcript Parsing
**Files:** `.claude/hooks/tapper-hook.js`, `tapper-server.js`

- [ ] Extract thinking tokens separately from usage data
- [ ] Capture error messages and stack traces from tool responses
- [ ] Track file paths being operated on (parse tool_input for paths)
- [ ] Detect programming language per operation (from file extension)
- [ ] Parse git commit messages for display
- [ ] Add response latency tracking (timestamp delta between events)

### 1.2 Performance Metrics Collection
**Files:** `tapper-server.js`, new `src/metrics/MetricsCollector.js`

- [ ] Create MetricsCollector class for centralized metrics
- [ ] Track response latency per tool
- [ ] Calculate cache hit rate (cache_read_tokens / total_input)
- [ ] Compute context efficiency (output / total tokens)
- [ ] Track tool success rate (completed vs errored)
- [ ] Store metrics in memory with configurable history depth

### 1.3 Session Pattern Analysis
**Files:** new `src/metrics/PatternAnalyzer.js`

- [ ] Detect "thinking" pauses (time between operations)
- [ ] Track tool transition patterns (Read→Edit→Write chains)
- [ ] Measure project switching frequency
- [ ] Identify peak activity times
- [ ] Calculate session "rhythm" metrics

### 1.4 Persistent Storage
**Files:** new `src/storage/DataStore.js`

- [ ] SQLite or JSON file-based storage for session history
- [ ] Store session summaries for historical analysis
- [ ] Store achievements and scores persistently
- [ ] Store daily challenge progress
- [ ] Implement data retention policies (keep last 30 days)

---

## Phase 2: Gamification System

### 2.1 Scoring Engine
**Files:** new `src/game/ScoringEngine.js`

- [ ] Define point values per tool type:
  - Read: 10 pts
  - Grep/Glob: 15 pts
  - Edit: 25 pts
  - Write: 30 pts
  - Bash: 20 pts
  - Task (sub-agent): 50 pts
  - Git commit: 100 pts
  - Git push: 150 pts
- [ ] Implement combo multiplier (rapid successive completions)
  - 2x after 5 tasks in 30 seconds
  - 3x after 10 tasks in 60 seconds
  - 5x after 20 tasks in 120 seconds
- [ ] Streak bonuses for uninterrupted work
- [ ] Penalty system for errors (-10 pts per error)
- [ ] Emit score events for UI updates

### 2.2 Achievement System
**Files:** new `src/game/AchievementManager.js`

- [ ] Define achievement categories:
  ```
  MILESTONES:
  - "First Blood" - Complete first task
  - "Century" - 100 tasks in one session
  - "Thousand" - 1000 tasks in one session

  SPEED:
  - "Speed Demon" - 50 tasks in 5 minutes
  - "Lightning" - 100 tasks in 10 minutes
  - "Blazing" - Process task in under 100ms

  ENDURANCE:
  - "Marathon Runner" - 2+ hour session
  - "Night Owl" - Active session past midnight
  - "Early Bird" - Session started before 6am

  QUALITY:
  - "Clean Sweep" - 0 errors in 100+ tasks
  - "Perfectionist" - 500 tasks, 0 errors
  - "Bug Squasher" - Recover from 10 errors

  DIVERSITY:
  - "Polyglot" - Work in 5+ languages
  - "Multi-tasker" - 5+ repos simultaneously
  - "Full Stack" - Use all tool types in one session

  GIT:
  - "Git Gud" - 10 commits in one session
  - "Pusher" - 5 pushes in one session
  - "Merge Master" - 3 merges in one session

  VOLUME:
  - "Deep Diver" - Read 1000+ files
  - "Architect" - Write 50+ new files
  - "Editor" - 500 edits in one session
  ```
- [ ] Track progress toward each achievement
- [ ] Emit unlock events with celebration animations
- [ ] Persist unlocked achievements

### 2.3 Daily Challenges
**Files:** new `src/game/ChallengeManager.js`

- [ ] Define challenge pool:
  - "Complete 100 Read operations"
  - "Make 3 commits without errors"
  - "Process tasks from 4 different repos"
  - "Maintain a 5x combo for 30 seconds"
  - "Achieve 500 points in 10 minutes"
  - "Use every tool type at least once"
- [ ] Generate 3 random challenges daily
- [ ] Track progress per challenge
- [ ] Award bonus points/achievements on completion
- [ ] Reset at midnight local time

---

## Phase 3: Enhanced Visualizations

### 3.1 Token Economy Dashboard
**Files:** new `src/ui/TokenDashboard.js`, update `missile.html`, `tapper.html`

- [ ] Real-time "fuel gauge" showing context window usage
  - Visual: vertical/radial gauge, 0-200k tokens
  - Color gradient: green → yellow → red
- [ ] Token burn rate graph (tokens/minute, last 10 minutes)
- [ ] Efficiency score display (output tokens / total tokens %)
- [ ] Projection calculator: "Context resets in ~X minutes"
- [ ] Breakdown pie: input vs output vs cache

### 3.2 Codebase Heat Map
**Files:** new `src/ui/HeatMap.js`

- [ ] Tree-map visualization of file system
- [ ] Color intensity based on touch frequency
- [ ] Pulsing animation on currently active files
- [ ] Click to see file-specific metrics
- [ ] Zoom/pan navigation
- [ ] Toggle between repos

### 3.3 Session Timeline
**Files:** new `src/ui/Timeline.js`

- [ ] Horizontal scrolling timeline
- [ ] Event markers color-coded by tool type
- [ ] Zoom in/out (minute → hour → session)
- [ ] Special markers for git operations, errors
- [ ] Hover for event details
- [ ] Click to jump to that point in log
- [ ] Export as image/video

### 3.4 Tool Usage Sunburst
**Files:** new `src/ui/Sunburst.js`

- [ ] D3.js sunburst chart
- [ ] Hierarchy: Session → Project → Tool → File
- [ ] Interactive drill-down on click
- [ ] Breadcrumb navigation
- [ ] Percentage labels
- [ ] Compare mode (two sessions side-by-side)

---

## Phase 4: Interactive Features

### 4.1 Filters & Focus Mode (#20)
**Files:** update `MissileUI.js`, `Dashboard.js`, new `src/ui/FilterPanel.js`

- [ ] Filter dropdown for tool types (multi-select)
- [ ] Project/repo filter dropdown
- [ ] Time range selector (last 5m, 15m, 1h, all)
- [ ] Search box for file path/operation text
- [ ] "Focus mode" button - single repo fullscreen
- [ ] Apply filters to all visualizations
- [ ] URL query params for shareable filter states

---

## Phase 5: Team Dashboard (#23)

### 5.1 Multi-User Architecture
**Files:** update `tapper-server.js`, new `src/team/TeamManager.js`

- [ ] User identification (from session data or config)
- [ ] Aggregate metrics across all connected users
- [ ] Real-time sync of team data via WebSocket

### 5.2 Team UI
**Files:** new `team.html`, new `src/team/TeamDashboard.js`

- [ ] Team leaderboard (daily, weekly, all-time)
- [ ] Activity feed of all team sessions
- [ ] Shared achievements display
- [ ] Team statistics summary
- [ ] Individual user drill-down

---

## Phase 6: Desktop Widget (#24)

### 6.1 Electron App Setup
**Files:** new `desktop/` directory

- [ ] Initialize Electron project
- [ ] Create main process (`desktop/main.js`)
- [ ] Create renderer with mini-visualizer
- [ ] Configure window: always-on-top, frameless, resizable

### 6.2 Widget Features
**Files:** `desktop/renderer.js`, `desktop/index.html`

- [ ] Mini activity indicator (pulsing orb)
- [ ] Current session stats (tasks, score, streak)
- [ ] System tray icon with context menu
- [ ] Notification toasts for achievements/commits
- [ ] Global hotkey (Ctrl+Shift+A) to show/hide
- [ ] Click to open full web dashboard

### 6.3 Packaging
- [ ] electron-builder configuration
- [ ] Windows installer (.exe)
- [ ] macOS app bundle (.dmg)
- [ ] Auto-update mechanism

---

## Phase 7: Reports (#29)

### 7.1 Report Generator
**Files:** new `src/reports/ReportGenerator.js`

- [ ] Daily summary template
- [ ] Weekly productivity report template
- [ ] Monthly trends template
- [ ] Data aggregation functions

### 7.2 Export Formats
**Files:** new `src/reports/Exporter.js`

- [ ] JSON export (raw data)
- [ ] CSV export (spreadsheet-friendly)
- [ ] HTML report (styled, printable)
- [ ] PDF export (using puppeteer or similar)

### 7.3 Report UI
**Files:** new `reports.html`, update navigation

- [ ] Report type selector
- [ ] Date range picker
- [ ] Preview pane
- [ ] Download buttons (JSON, CSV, HTML, PDF)
- [ ] Email scheduling (future: requires email service)

---

## Phase 8: Tamagotchi Cabinet (#30)

### 8.1 Pet System Design
**Files:** new `src/tamagotchi/TamagotchiGame.js`

- [ ] Pet state model:
  ```javascript
  {
    name: "Claude-chan",
    hunger: 100,      // Decreases over time, fed by tasks
    happiness: 100,   // Based on success rate
    energy: 100,      // Decreases with activity, recovers with pauses
    age: 0,           // Days since creation
    evolution: 0,     // 0=egg, 1=baby, 2=child, 3=teen, 4=adult, 5=elder
    mood: "happy",    // happy, content, sad, sick, sleeping
    lastFed: Date,
    personality: null // Determined by usage patterns
  }
  ```

### 8.2 Pet Mechanics
- [ ] Hunger decreases 1 point per minute without tasks
- [ ] Each task "feeds" the pet (hunger +5 to +20 based on complexity)
- [ ] Happiness affected by error rate (errors = sadness)
- [ ] Energy depletes with high activity, recovers during pauses
- [ ] Mood determined by composite of stats
- [ ] Death if hunger reaches 0 (can be revived, resets stats)

### 8.3 Evolution System
- [ ] Egg → Baby: After 100 tasks
- [ ] Baby → Child: After 500 tasks + 1 day old
- [ ] Child → Teen: After 2000 tasks + 3 days old
- [ ] Teen → Adult: After 5000 tasks + 7 days old
- [ ] Adult → Elder: After 20000 tasks + 30 days old
- [ ] Evolution appearance based on dominant tool usage:
  - Heavy Read usage → "Scholar" form
  - Heavy Edit usage → "Artisan" form
  - Heavy Bash usage → "Engineer" form
  - Heavy Git usage → "Guardian" form
  - Balanced → "Sage" form

### 8.4 Pet Animations
**Files:** new `src/tamagotchi/PetRenderer.js`

- [ ] Pixel art sprite sheets for each evolution/form
- [ ] Idle animations (breathing, blinking)
- [ ] Eating animation (when task completes)
- [ ] Happy animation (celebration)
- [ ] Sad animation (on errors)
- [ ] Sleeping animation (during inactivity)
- [ ] Evolution transformation animation
- [ ] Death/revival animation

### 8.5 Tamagotchi UI
**Files:** new `tamagotchi.html`, new `tamagotchi-styles.css`

- [ ] Retro LCD-style frame (classic Tamagotchi shell)
- [ ] Stats bars (hunger, happiness, energy)
- [ ] Age/evolution display
- [ ] Activity log (last 5 events)
- [ ] Pet name (editable)
- [ ] Mini-games? (future enhancement)

### 8.6 Integration
- [ ] Add cabinet to index.html
- [ ] Connect to same WebSocket feed as other games
- [ ] Persist pet state to localStorage/file
- [ ] Sync pet across sessions

---

## Phase 9: UI Polish & Integration

### 9.1 Navigation
- [ ] Unified header/nav bar across all pages
- [ ] Quick-switch between cabinets
- [ ] Settings panel (themes, sounds, preferences)
- [ ] Help/tutorial overlays

### 9.2 Notifications System
**Files:** new `src/ui/NotificationManager.js`

- [ ] Toast notification queue
- [ ] Achievement unlock notifications
- [ ] Challenge completion notifications
- [ ] Error alerts
- [ ] Desktop notification API integration

### 9.3 Settings & Preferences
**Files:** new `src/ui/Settings.js`

- [ ] Theme selection
- [ ] Sound on/off
- [ ] Notification preferences
- [ ] Data retention settings
- [ ] Export/import settings

---

## Implementation Order (Recommended)

1. **Phase 1: Data Infrastructure** - Required foundation for everything else
2. **Phase 2: Gamification** - High impact, builds on Phase 1
3. **Phase 3: Visualizations** - Depends on Phase 1 metrics
4. **Phase 8: Tamagotchi** - Can be built in parallel after Phase 1
5. **Phase 4: Filters** - Enhances existing UIs
6. **Phase 7: Reports** - Depends on Phase 1 data
7. **Phase 5: Team Dashboard** - Extension of existing system
8. **Phase 6: Desktop Widget** - Separate project, can be last
9. **Phase 9: Polish** - Final integration pass

---

## File Structure (New Files)

```
src/
├── metrics/
│   ├── MetricsCollector.js
│   └── PatternAnalyzer.js
├── storage/
│   └── DataStore.js
├── game/
│   ├── ScoringEngine.js
│   ├── AchievementManager.js
│   └── ChallengeManager.js
├── ui/
│   ├── TokenDashboard.js
│   ├── HeatMap.js
│   ├── Timeline.js
│   ├── Sunburst.js
│   ├── FilterPanel.js
│   ├── NotificationManager.js
│   └── Settings.js
├── team/
│   ├── TeamManager.js
│   └── TeamDashboard.js
├── reports/
│   ├── ReportGenerator.js
│   └── Exporter.js
└── tamagotchi/
    ├── TamagotchiGame.js
    ├── PetRenderer.js
    └── main.js

desktop/
├── main.js
├── renderer.js
├── preload.js
├── index.html
└── package.json

tamagotchi.html
tamagotchi-styles.css
team.html
reports.html
```

---

## Estimated Complexity

| Phase | Complexity | Dependencies |
|-------|------------|--------------|
| 1. Data Infrastructure | Medium | None |
| 2. Gamification | Medium | Phase 1 |
| 3. Visualizations | High | Phase 1, D3.js |
| 4. Filters | Low | Existing UI |
| 5. Team Dashboard | Medium | Phase 1 |
| 6. Desktop Widget | High | Electron |
| 7. Reports | Medium | Phase 1 |
| 8. Tamagotchi | High | Phase 1 |
| 9. Polish | Low | All phases |

---

## Notes

- All phases should maintain backward compatibility with existing features
- Each component should have demo mode support for testing
- Consider performance with high-frequency events
- Mobile responsiveness for web UIs
- Accessibility considerations (color contrast, screen readers)
