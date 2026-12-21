let timer = 0;

export function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(hideToast, 4000);
}

export function hideToast() {
  clearTimeout(timer);
  document.getElementById("toast").classList.remove("show");
}
