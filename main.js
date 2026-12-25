document.addEventListener('DOMContentLoaded', () => {
  const actionButton = document.getElementById('actionButton');
  const message = document.getElementById('message');

  actionButton?.addEventListener('click', () => {
    if (!message) {
      return;
    }

    message.textContent = window.miniappI18n.t('app.greeting');
  });
});