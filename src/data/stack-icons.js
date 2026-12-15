// Icon and colour for each tool as it is written in "Built with" lines and WinWin card tags.
// Brand logos are Simple Icons (CC0) in their official colours; generic tools use Bootstrap Icons
// (MIT) in the site's ink blue. A tool not listed here shows as a plain chip. null = lettered badge.
const ink = '#305B80';
const frappe = ['si-frappe', '#0089FF'];
const redis = ['si-redis', '#FF4438'];
const vue = ['si-vuedotjs', '#4FC08D'];
const react = ['si-react', '#61DAFB'];
const telegram = ['si-telegram', '#26A5E4'];
const model = ['bi-cpu', ink];

export const stackIcons = {
  'Next.js': ['si-nextdotjs', '#000000'],
  React: react,
  'React Native': react,
  Convex: [null, '#EE342F'],
  'Cloudflare R2': ['si-cloudflare', '#F38020'],
  'shadcn/ui': ['si-shadcnui', '#000000'],
  Vue: vue,
  'Vue 3': vue,
  PrimeVue: ['si-primevue', '#41B883'],
  'Nuxt 4': ['si-nuxtdotjs', '#00DC82'],
  TypeScript: ['si-typescript', '#3178C6'],
  JavaScript: ['si-javascript', '#F7DF1E'],
  Python: ['si-python', '#3776AB'],
  Android: ['si-android', '#34A853'],
  Frappe: frappe,
  'Frappe / ERPNext': frappe,
  ERPNext: frappe,
  'Frappe app': frappe,
  'Frappe bench': frappe,
  'Frappe v15': frappe,
  MariaDB: ['si-mariadb', '#003545'],
  Redis: redis,
  'Redis RQ': redis,
  'Redis queue': redis,
  'Redis / RQ': redis,
  IndexedDB: ['bi-database', ink],
  'Spring Boot': ['si-springboot', '#6DB33F'],
  NestJS: ['si-nestjs', '#E0234E'],
  Java: ['si-openjdk', '#000000'],
  'Android car-app library': ['si-android', '#34A853'],
  Gradle: ['si-gradle', '#02303A'],
  Expo: ['si-expo', '#000020'],
  'ONNX Runtime': ['si-onnx', '#005CED'],
  'OpenCV.js': ['si-opencv', '#5C3EE8'],
  'Jinja print formats': ['si-jinja', '#B41717'],
  systemd: [null, '#30D475'],
  Docker: ['si-docker', '#2496ED'],
  Linux: ['si-linux', '#FCC624'],
  CI: ['si-githubactions', '#2088FF'],
  'Claude Code': ['si-claude', '#D97757'],
  Codex: ['si-openai', '#412991'],
  Playwright: [null, '#2EAD33'],
  'Telegram bot': telegram,
  'Telegram Bot API': telegram,
  S3: ['bi-bucket', ink],
  OCR: ['bi-file-earmark-text', ink],
  'PDF parsing': ['bi-file-earmark-pdf', ink],
  'Barcode / QR': ['bi-qr-code', ink],
  Geolocation: ['bi-geo-alt', ink],
  'Print CSS': ['bi-printer', ink],
  'Telemetry API': ['bi-speedometer2', ink],
  'LLM APIs': model,
  'OpenRouter vision model': model,
  'Web deployment page': ['bi-window-stack', ink],
};
