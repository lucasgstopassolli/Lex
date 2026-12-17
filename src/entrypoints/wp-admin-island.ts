import { createApp } from 'vue';
import ToolIsland from '@/features/wordpress/ToolIsland.vue';

const ISLAND_STYLES = `
:host {
  all: initial;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
}
.lex-island {
  position: fixed;
  bottom: 20px;
  right: 24px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.lex-trigger {
  width: 52px;
  height: 52px;
  border-radius: 999px;
  border: 1px solid rgba(169, 181, 255, 0.35);
  background: rgba(8, 10, 19, 0.92);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(66, 74, 255, 0.3) inset;
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 150ms ease, border-color 150ms ease;
}
.lex-trigger:hover {
  transform: scale(1.06);
  border-color: #7885ff;
}
.lex-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid rgba(169, 181, 255, 0.25);
  background: rgba(8, 10, 19, 0.94);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  opacity: 0;
  transition: opacity 250ms ease;
}
.lex-bar.is-visible {
  opacity: 1;
}
.lex-btn {
  border: 1px solid rgba(120, 133, 255, 0.35);
  background: rgba(66, 74, 255, 0.24);
  color: #f5f6ff;
  font-size: 12px;
  font-weight: 600;
  padding: 7px 12px;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease;
}
.lex-btn:hover {
  background: #424aff;
  border-color: #a9b5ff;
}
.lex-feedback {
  font-size: 11px;
  color: #cfd7ff;
  background: rgba(8, 10, 19, 0.95);
  border: 1px solid rgba(169, 181, 255, 0.25);
  padding: 5px 10px;
  border-radius: 8px;
}
`;

export default defineUnlistedScript(() => {
  if (document.getElementById('lex-tool-island-host')) return;

  const host = document.createElement('div');
  host.id = 'lex-tool-island-host';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = ISLAND_STYLES;
  shadow.appendChild(style);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  createApp(ToolIsland).mount(mountPoint);
});
