// Plain data, importable from Node scripts. Images are resolved in images.js (Astro only).
// `note` is the handwritten scribble under each project's picture; `stamp` is the rubber stamp on it.
export const projects = [
  {
    slug: 'bokkeh', name: 'Bokkeh', kind: 'Independent product', stamp: 'Live',
    summary: 'Find a photographer, book the session, done.',
    detail: 'My own booking platform for photographers and studios. Portfolios, bookings, payments and client galleries all live in one place.',
    hard: 'CHIP payments and the WhatsApp AI booking bot each break in their own special ways, so each one gets its own boundary and its own state.',
    stack: 'Next.js · Convex · Cloudflare R2',
    link: 'https://bokkeh.app', action: 'Visit Bokkeh',
    shots: { desktop: 'Bokkeh homepage on desktop', mobile: 'Bokkeh homepage on a phone' },
    note: 'from "nice photos!" to a booked session',
  },
  {
    slug: 'momenloka', name: 'MomenLoka', kind: 'Independent product', stamp: 'Live',
    summary: 'Wedding invites, minus some of the stress.',
    detail: 'Digital invitations with an editor, templates and RSVP. There’s a photobooth service for weddings and events too.',
    hard: 'The editor has to make room for the invitation and its controls at the same time, without one elbowing the other off the screen.',
    stack: 'Next.js · Convex · shadcn/ui',
    link: 'https://momenloka.com', action: 'Visit MomenLoka',
    shots: { desktop: 'MomenLoka homepage on desktop with an invitation preview', mobile: 'MomenLoka homepage on a phone' },
    note: 'pick a template, send it, watch the RSVPs roll in',
  },
  {
    slug: 'delivery-workflow', name: 'Delivery workflow', kind: 'ERP system', stamp: 'Day job',
    summary: 'Getting the plan from the office to the driver’s phone.',
    detail: 'Day job at WinWin Food Industries, an F&B manufacturer and distributor in Malaysia. Delivery planning plus a mobile driver workflow, built for plans that change and signal that drops.',
    hard: 'A retry has to be safe even when the server got the request but the driver’s phone never heard back.',
    stack: 'Vue · Python · Frappe / ERPNext',
    flow: [
      { title: 'Plan the trip', note: 'Board and calendar on an operational day, not midnight to midnight.' },
      { title: 'Capture delivery', note: 'Confirmations, photos and cannot-deliver actions queue on the device when the signal drops.' },
      { title: 'Sync the record', note: 'Replay in capture order; a request ID and a unique constraint stop duplicates.' },
    ],
    note: 'zero bars? it queues up and catches up later',
  },
  {
    slug: 'production-planning', name: 'Production planning', kind: 'ERP system', stamp: 'Day job',
    summary: 'Orders change. The plan has to keep up.',
    detail: 'Manufacturing planning that ties sales orders, bills of materials and packing rules together, without trampling work that’s already started.',
    hard: 'Working out which order changes are safe to carry into a plan, and leaving plans with work in progress alone.',
    stack: 'Vue · Python · Frappe / ERPNext',
    flow: [
      { title: 'Sales order', note: 'Bill of materials, packing requirements and quantity.' },
      { title: 'Production plan', note: 'Changes reach draft blocks only; blocks with work in progress are skipped and reported.' },
      { title: 'Material demand', note: 'Shows the effective packing substitutions, not just the original bill of materials.' },
    ],
    note: 'drafts update, started work stays untouched',
  },
  {
    slug: 'aifiqh', name: 'AI Fiqh', kind: 'Freelance · FiqhTech', stamp: 'Live',
    summary: 'Ask about Islamic knowledge, watch the answer stream in with sources.',
    detail: 'Freelance work for FiqhTech: a web app with AI chat and a digital library. I built the streaming chat interface and ran the background-worker server for bulk email.',
    hard: 'Keeping streamed tokens, tool-call steps and message IDs in order across every answer mode. No duplicates, no jumbled replies.',
    stack: 'Next.js · React · Spring Boot · NestJS · systemd',
    link: 'https://chat.aifiqh.com', action: 'Open AI Fiqh',
    shots: { desktop: 'AI Fiqh chat on desktop, signed out: library, collections and a message box with answer modes', mobile: 'AI Fiqh chat on a phone, signed out' },
    flow: [
      { title: 'Ask', note: 'Pick an answer mode and send a question.' },
      { title: 'Stream', note: 'Answer chunks and tool steps arrive as server-sent events.' },
      { title: 'Answer', note: 'Text fills in live, with a tab for the original source.' },
    ],
    note: 'answers type themselves out live, sources included',
  },
  {
    slug: 'amjohor', name: 'AM Johor', kind: 'Freelance · Treom Tech', stamp: 'In progress',
    summary: 'One portal for following council members’ work across Johor.',
    detail: 'Freelance through Treom Tech: a Malay-language Nuxt 4 staff portal for a Johor state-level programme. Staff follow council members’ activity, review it and pull performance reports.',
    hard: 'Every staff role needs the right view and the right scope across many local authorities, all inside one portal.',
    stack: 'Nuxt 4 · Vue 3 · TypeScript',
    flow: [
      { title: 'Follow activity', note: 'Staff see the activity in their area.' },
      { title: 'Review', note: 'Feedback and appeals in one flow.' },
      { title: 'Report', note: 'Performance for a member, an area or the state, as PDF or CSV.' },
    ],
    note: 'the screens are confidential, so here’s the flow',
  },
  {
    slug: 'driveboard', name: 'DriveBoard', kind: 'Personal exploration', stamp: 'Side quest',
    summary: 'A car dashboard built around my own daily drive.',
    detail: 'An Android Auto screen for my own car: music, weather, prayer times and Quran, in layouts I can rearrange.',
    hard: 'Android Auto picks the layout by app category, so a live map beside the board took a second car app.',
    stack: 'Java · Android car-app library · Gradle',
    shots: { desktop: 'DriveBoard in the Android Auto simulator: clock, next prayer time with all five times, a song playing with album art and controls, and weather' },
    note: 'next prayer time, always in view',
  },
  {
    slug: 'little-things', name: 'Little Things', kind: 'Personal app', stamp: 'Side quest',
    summary: 'A scrapbook diary that never leaves your phone.',
    detail: 'Snap a photo or a short clip, lift an object out of it right on the phone, and stick it on a paper page with a caption, place and date.',
    hard: 'Cutting an object out of a photo or video entirely on the phone, plus tools to fix the edges the model gets wrong.',
    stack: 'Expo · React Native · TypeScript · ONNX Runtime',
    flow: [
      { title: 'Capture', note: 'A 4:3 camera preview, hold-to-record video, or the system photo picker.' },
      { title: 'Cut', note: 'Hold an object to lift it with on-device EdgeTAM; trace, erase, restore and undo.' },
      { title: 'Keep', note: 'Paper themes, caption, place and date; export a high-resolution PNG.' },
    ],
    note: 'your day, cut out and stuck on paper',
  },
].map((project, i) => ({ ...project, number: String(i + 1).padStart(2, '0') }));

// Kind of work: the contents groups, and the colour and icon each project carries across the site.
// Colours reuse the stamp palette: own products red (Live), day job blue, freelance amber, personal green.
export const groups = {
  own: { title: 'My own products', icon: 'bi-rocket-takeoff' },
  erp: { title: 'Day job at WinWin', icon: 'bi-briefcase' },
  freelance: { title: 'Freelance gigs', icon: 'bi-laptop' },
  fun: { title: 'Just for fun', icon: 'bi-controller' },
};
export const groupOf = p => p.kind.startsWith('Independent') ? 'own'
  : p.kind === 'ERP system' ? 'erp' : p.kind.startsWith('Freelance') ? 'freelance' : 'fun';
