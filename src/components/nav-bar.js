customElements.define('nav-bar', class NavBar extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:'open'});
  }
  connectedCallback(){ this.render(); }
  navigate(route){
    this.dispatchEvent(new CustomEvent('navigate', { bubbles:true, composed:true, detail:{route} }));
  }
  render(){
    this.shadowRoot.innerHTML = `
      <style>
        header { display:flex; align-items:center; gap:16px; padding:12px 16px; border-bottom:1px solid #1f2937; background:#0d1016; position:sticky; top:0; z-index:1; }
        .brand { font-weight:600; letter-spacing:0.3px; }
        nav a { margin-right:12px; color:#cbd5e1; cursor:pointer; }
        nav a:hover { color:#fff; }
      </style>
      <header>
        <div class="brand">cv2job</div>
        <nav>
          <a data-route="jobs">Jobs</a>
          <a data-route="experience">Experience</a>
          <a data-route="settings">Settings</a>
          <a href="./GOALS.md" target="_blank" rel="noopener">Docs</a>
        </nav>
      </header>
    `;
    this.shadowRoot.querySelectorAll('a[data-route]').forEach(a=>{
      a.addEventListener('click', (e)=>{
        e.preventDefault();
        this.navigate(a.getAttribute('data-route'));
      });
    });
  }
});

