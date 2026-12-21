/* Página simples para rotas desconhecidas, lições por publicar e falhas de carregamento. */
import { html, render } from "../core/html.js";

export function renderMessage(root, { title, text, link, onRetry }) {
  render(root, html`
    <div class="message">
      <h1 tabindex="-1">${title}</h1>
      <p>${text}</p>
      <div class="message-actions">
        ${onRetry && html`<button class="btn primary" type="button" data-retry>Tentar outra vez</button>`}
        ${link && html`<a class="btn" href="${link.href}">${link.label}</a>`}
      </div>
    </div>`);
  root.querySelector("[data-retry]")?.addEventListener("click", onRetry);
}
