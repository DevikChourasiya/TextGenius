/**
 * TextGenius Frontend Utility Helpers
 * Pure Vanilla JavaScript — formatting, metrics, safe rendering, clipboard, and toasts.
 */

const TextGeniusUtils = (() => {
  const CONTENT_TYPE_LABELS = {
    blog_post: 'Blog Post',
    email: 'Email',
    social_media: 'Social Media',
    product_description: 'Product Description',
    essay: 'Essay Writing',
    short_story: 'Short Story',
    general: 'General Text',
  };

  const TONE_LABELS = {
    professional: 'Professional',
    friendly: 'Friendly',
    creative: 'Creative',
    informative: 'Informative',
    formal: 'Formal',
  };

  const LENGTH_LABELS = {
    short: 'Short',
    medium: 'Medium',
    long: 'Long',
    detailed: 'Detailed',
  };

  const CREATIVITY_META = {
    precise: { label: 'Precise', temp: '0.25' },
    balanced: { label: 'Balanced', temp: '0.65' },
    creative: { label: 'Creative', temp: '0.90' },
    imaginative: { label: 'Highly Creative', temp: '1.00' },
  };

  function getContentTypeLabel(key) {
    return CONTENT_TYPE_LABELS[key] || key || 'General Text';
  }

  function getToneLabel(key) {
    return TONE_LABELS[key] || key || 'Professional';
  }

  function getLengthLabel(key) {
    return LENGTH_LABELS[key] || key || 'Medium';
  }

  function getCreativityMeta(key) {
    return CREATIVITY_META[key] || CREATIVITY_META.balanced;
  }

  function computeCounts(text) {
    const trimmed = (text || '').trim();
    const chars = trimmed.length;
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const readMinutes = words > 0 ? Math.max(1, Math.ceil(words / 200)) : 0;
    return { words, chars, readMinutes };
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Safely formats plain/markdown-like AI text into clean HTML (XSS-safe).
   * Supports headings (#, ##, ###), bold (**text**), italic (*text*), bullet lists, and paragraphs.
   */
  function formatOutputHtml(rawText) {
    if (!rawText) return '';

    const escaped = escapeHtml(rawText.replace(/\r\n/g, '\n'));
    const lines = escaped.split('\n');
    const htmlParts = [];
    let inUl = false;
    let inOl = false;

    const formatInline = (line) =>
      line
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');

    const closeLists = () => {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();

      if (!trimmed) {
        closeLists();
        continue;
      }

      if (/^###\s+/.test(trimmed)) {
        closeLists();
        htmlParts.push(`<h3>${formatInline(trimmed.replace(/^###\s+/, ''))}</h3>`);
      } else if (/^##\s+/.test(trimmed)) {
        closeLists();
        htmlParts.push(`<h2>${formatInline(trimmed.replace(/^##\s+/, ''))}</h2>`);
      } else if (/^#\s+/.test(trimmed)) {
        closeLists();
        htmlParts.push(`<h1>${formatInline(trimmed.replace(/^#\s+/, ''))}</h1>`);
      } else if (/^[-*•]\s+/.test(trimmed)) {
        if (inOl) {
          htmlParts.push('</ol>');
          inOl = false;
        }
        if (!inUl) {
          htmlParts.push('<ul>');
          inUl = true;
        }
        htmlParts.push(`<li>${formatInline(trimmed.replace(/^[-*•]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(trimmed)) {
        if (inUl) {
          htmlParts.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          htmlParts.push('<ol>');
          inOl = true;
        }
        htmlParts.push(`<li>${formatInline(trimmed.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        closeLists();
        htmlParts.push(`<p>${formatInline(trimmed)}</p>`);
      }
    }

    closeLists();
    return htmlParts.join('');
  }

  function formatDate(isoString) {
    if (!isoString) return 'Just now';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  function formatNumber(num) {
    return new Intl.NumberFormat().format(Number(num) || 0);
  }

  /**
   * Copies text to clipboard using Navigator Clipboard API with execCommand fallback.
   */
  async function copyToClipboard(text) {
    if (!text) return false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_err) {
        // Fallback below
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (_err) {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }

  function downloadTextFile(text, filename = 'textgenius-output.txt') {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function showToast(message, variant = 'primary') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const iconMap = {
      primary: 'bi-stars',
      success: 'bi-check-circle-fill',
      danger: 'bi-exclamation-circle-fill',
      warning: 'bi-exclamation-triangle-fill',
    };

    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center text-bg-${variant} border-0`;
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    toastEl.setAttribute('aria-atomic', 'true');
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2">
          <i class="bi ${iconMap[variant] || 'bi-info-circle-fill'}"></i>
          <span>${escapeHtml(message)}</span>
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;

    container.appendChild(toastEl);
    const bsToast = new bootstrap.Toast(toastEl, { delay: 3200 });
    bsToast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  }

  return {
    getContentTypeLabel,
    getToneLabel,
    getLengthLabel,
    getCreativityMeta,
    computeCounts,
    escapeHtml,
    formatOutputHtml,
    formatDate,
    formatNumber,
    copyToClipboard,
    downloadTextFile,
    showToast,
  };
})();
