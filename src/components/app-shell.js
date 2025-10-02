import { send } from '../worker-client.js';
import './nav-bar.js';
import '../views/jobs-view.js';
import '../views/experience-view.js';
import '../views/settings-view.js';

customElements.define('app-shell', class AppShell extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.route = 'jobs';
  }
  connectedCallback() {
    this.render();
    this.shadowRoot.addEventListener('navigate', (e) => {
      this.route = e.detail?.route || 'jobs';
      this.render();
    });
  }
  render() {
    this.shadowRoot.innerHTML = `
      <style>
        .layout { display:grid; grid-template-rows: auto 1fr; height:100vh; }
        main { padding: 16px; overflow:auto; }
      </style>
      <div class="layout">
        <nav-bar></nav-bar>
        <main>
          ${this.route === 'jobs' ? '<jobs-view></jobs-view>' : ''}
          ${this.route === 'experience' ? '<experience-view></experience-view>' : ''}
          ${this.route === 'settings' ? '<settings-view></settings-view>' : ''}
        </main>
      </div>
    `;
  }
});

