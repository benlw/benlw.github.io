(function () {
  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    const previousFocus = document.activeElement;
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    try {
      helper.select();
      return document.execCommand('copy');
    } finally {
      helper.remove();
      previousFocus?.focus({ preventScroll: true });
    }
  }

  function initContactCopy() {
    document.querySelectorAll('.copy-contact').forEach((contact) => {
      const button = contact.querySelector('button');
      const status = contact.querySelector('.copy-status');
      const id = status.querySelector('strong');
      const text = id.textContent;
      let timer;
      let attempt = 0;

      function dismiss() {
        attempt++;
        window.clearTimeout(timer);
        button.classList.remove('is-copied');
        status.replaceChildren();
      }

      button.addEventListener('click', async () => {
        dismiss();
        const current = attempt;
        status.textContent = 'Copying...';
        const copied = await copyText(text).catch(() => false);
        if (current !== attempt) return;

        status.replaceChildren(copied ? 'Copied: ' : 'Copy manually: ', id);
        if (copied) {
          button.classList.add('is-copied');
          timer = window.setTimeout(dismiss, 3000);
        }
      });

      document.addEventListener('pointerdown', (event) => {
        if (!contact.contains(event.target)) dismiss();
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') dismiss();
      });

      // Keep the ID visible for manual copying until the button is ready.
      status.replaceChildren();
      button.hidden = false;
    });
  }

  function initCodeCopy() {
    document.querySelectorAll('pre > code').forEach((code) => {
      const tools = document.createElement('span');
      tools.className = 'code-tools';
      const message = document.createElement('span');
      message.setAttribute('role', 'status');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-code-btn';
      button.setAttribute('aria-live', 'polite');
      button.textContent = 'Copy';
      tools.append(message, button);
      code.before(tools);

      let timer;
      button.addEventListener('click', async () => {
        if (button.hasAttribute('aria-busy')) return;
        window.clearTimeout(timer);
        button.setAttribute('aria-busy', 'true');
        button.textContent = 'Copying...';
        message.textContent = '';
        const copied = await copyText(code.textContent).catch(() => false);
        button.removeAttribute('aria-busy');
        if (copied) {
          button.textContent = 'Copied';
          timer = window.setTimeout(() => { button.textContent = 'Copy'; }, 2500);
        } else {
          button.textContent = 'Copy';
          window.getSelection()?.selectAllChildren(code);
          message.textContent = 'Copy failed. Please copy the code manually.';
        }
      });
    });
  }

  initContactCopy();
  initCodeCopy();
})();
