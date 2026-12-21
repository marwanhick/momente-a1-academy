if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .catch((error) => console.warn('تعذر تسجيل وضع العمل دون اتصال.', error));
  });
}
