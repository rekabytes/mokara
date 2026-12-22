# SPEC: Task in Motion

GOAL: Viewer sees a task flow from creation to completion and feels "this is how task management should work—simple and satisfying."

OUTPUT: HyperFrames, 1920 x 1080, 30fps

TIME: 35 seconds x 30fps = 1050 frames; Music at 120 BPM = 60 frames per beat, 240 frames per bar

LOOK:
- Ground: Gradient from #6366f1 (top) to #8b5cf6 (bottom), smooth blend, no texture
- Ink: #0f172a for primary text, #ffffff for text on colored surfaces
- Accent: #3b82f6 appears on active/focus states, progress indicators, and the end card
- Display: Inter Bold, 96px (8.9% of frame height), -2% tracking
- Body: Inter Medium, 32px (3% of frame height), -1% tracking
- Small labels: Inter Regular, 24px (2.2% of frame height)
- Medium: Product UI cards floating on gradient — cards are #ffffff with 8px border-radius, 
  0 8px 24px rgba(15,23,42,0.12) shadow, no borders
- Light and depth: Shadow offset (0, 8px), blur 24px, opacity 0.12; no grain; no vignette
- Cards appear at 85% scale, spring to 100%; cursor is 48px (4.4% of short side)

OBJECTS:
- Task card: white rounded rectangle, 480x280px, with visible title field, status badge, priority dot
- Status badges: pill-shaped, 80x28px, rounded, colored fills (gray #94a3b8 for todo, 
  blue #3b82f6 for in progress, green #22c55e for done)
- Priority indicator: 12px circular dot, positioned top-right of card 
  (gray #94a3b8 low, amber #f59e0b medium, red #ef4444 high)
- Cursor: clean pointer, 48px tall, white with black outline, casts 2px soft shadow
- Team avatar: 40px circle with colored background and white initial letter
- Checkmark: clean vector check, 32px, white on colored background
- Mokara wordmark: Inter Bold, clean letterforms, no special effects

MOTION:
- Enter ease: back.out(1.4) for cards and objects appearing
- Move ease: power2.inOut for position changes and morphs
- Exit ease: power3.in for elements leaving
- Camera: power2.inOut for any scale/position changes
- Springs: damping 0.55 for hover/active feedback (cursor interactions)
- Durations: Object appearance 20 frames (0.67s), morphs 24 frames (0.8s), 
  cursor moves 15 frames (0.5s), quick interactions 12 frames (0.4s)
- Staggers: When multiple items appear, 6 frames (0.2s) between each

SHOTS:
1. F0-90 (0-3s): Blank card appears center frame at 85% scale, springs to 100%. 
   Cursor enters from left, moves to title field. Field glows accent blue. 
   UI click sound. → Cursor clicks, title field becomes active

2. F90-180 (3-6s): "Launch new website" types in (8 frames per letter reveal). 
   Card morphs to show description field appearing below. Cursor moves down. 
   Typing sound (subtle). → Title complete, moves to next field

3. F180-270 (6-9s): Priority dot appears top-right, cycling colors (low→medium→high) 
   in 18-frame steps. Lands on high (red). Card scales 102% on each change. 
   Soft pop sound on each change. → Priority set, status badge slides in

4. F270-390 (9-13s): Status badge slides in from right as gray "To Do", 
   card moves left 120px to make room. Cursor clicks badge, it morphs through colors: 
   gray→blue "In Progress" (F300-324), holds, then blue→green "Done" (F360-384). 
   Satisfying chime on done. → Status reaches done, team element enters

5. F390-510 (13-17s): Team avatar (circle with "S") flies in from top-right, 
   lands in bottom-left of card. Second avatar "J" follows 6 frames later, 
   lands beside first. Card expands height by 40px to accommodate. 
   Subtle whoosh sounds. → Team assembled, multiple cards appear

6. F510-660 (17-22s): Original card scales down to 65%, moves to left third. 
   Two more task cards appear (center and right), staggered 6 frames apart. 
   All three show different states: left is done (green), center is in progress (blue), 
   right is todo (gray). Camera pulls back slightly (root scales 0.9). 
   Upward scale with music. → Board view established, focus on done card

7. F660-810 (22-27s): Camera pushes into left (done) card, it scales to 110%, 
   center/right cards fade to 0.3 opacity. Large checkmark animates in center of 
   done card (stroke draws 0→1 over 18 frames), then fills with green. 
   Success chime (bigger). → Victory moment complete, title appears

8. F810-930 (27-31s): Done card and checkmark fade out. Large text appears center: 
   "Ship faster together" (Ship and together in ink, "faster" in accent blue). 
   Text scales from 90% with back.out(1.3). Hold 2s. 
   Music builds. → Call to action, brand enters

9. F930-1050 (31-35s): Text fades. Mokara wordmark appears center (Inter Bold, 160px), 
   cursor moves to it and clicks. On click, accent color fills through wordmark 
   bottom-to-top (18 frames). Below it: "mokara.app" in body size. Hold 2.5s. 
   Warm pad sustains. → End card holds

BANNED:
- Dark void backgrounds
- Glow, bloom, particles, mesh gradients
- Glass cards, glassmorphism effects
- Everything fading and sliding up uniformly
- Text moving while being read
- Docked logo in corner
- Three static cards in a row (our cards tell a story through states)
- Dimmed screenshots with titles over them
- Corner labels, brackets, HUD decorations
- Italic accent words, numbered labels, monospace caps

QA:
- F90: Title field is active (glowing), cursor is positioned on it
- F270: Priority dot shows red (high), card shows all content clearly
- F384: Status badge is green "Done", card is properly composed with all elements
- F510: Team avatars are visible and properly positioned
- F660: Three cards visible showing different states, scaled appropriately
- F810: Checkmark is fully drawn and filled on done card
- F930: "Ship faster together" text is clear and properly styled
- F1035: Mokara wordmark with filled accent, URL below, held steady
