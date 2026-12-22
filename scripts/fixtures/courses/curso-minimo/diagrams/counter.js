export function mount(element) {
  let clicks = 0;
  const button = document.createElement("button");
  button.id = "counter";
  button.textContent = "0";
  button.addEventListener("click", () => { button.textContent = String(++clicks); });
  element.append(button);
  const show = ({ detail }) => { clicks = Number(detail); button.textContent = detail; };
  element.addEventListener("diagram:show", show);
  return { destroy: () => { element.removeEventListener("diagram:show", show); button.remove(); } };
}
