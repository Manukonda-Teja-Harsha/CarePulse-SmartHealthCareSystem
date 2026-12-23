import { useEffect } from 'react';
import { useLanguageStore } from '../store/language';
import { translatePhrase } from './fullDictionary';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'KBD', 'PRE', 'TEXTAREA']);
const originalTextMap = new WeakMap();
const originalAttrMap = new WeakMap();

function shouldSkipElement(el) {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('[data-no-translate="true"]')) return true;
  return false;
}

function translateTextNode(node, lang) {
  const parent = node.parentElement;
  if (!parent || shouldSkipElement(parent)) return;

  const currentVal = node.nodeValue || '';
  if (!originalTextMap.has(node)) {
    // Only capture English strings that we actually translate (never overwrite React i18n nodes)
    if (!currentVal.trim() || !/[A-Za-z]/.test(currentVal)) return;
    if (lang !== 'en') {
      const candidate = translatePhrase(currentVal, lang);
      if (candidate === currentVal) return;
      originalTextMap.set(node, currentVal);
      node.nodeValue = candidate;
    } else {
      originalTextMap.set(node, currentVal);
    }
    return;
  }

  const original = originalTextMap.get(node);
  const next = lang === 'en' ? original : translatePhrase(original, lang);
  if (next !== original && node.nodeValue !== next) {
    node.nodeValue = next;
  } else if (lang === 'en' && node.nodeValue !== original) {
    node.nodeValue = original;
  }
}

function translateAttributes(el, lang) {
  if (!el || el.nodeType !== 1 || shouldSkipElement(el)) return;
  for (const attr of ['placeholder', 'title', 'aria-label']) {
    if (!el.hasAttribute(attr)) continue;
    let saved = originalAttrMap.get(el);
    if (!saved) {
      saved = {};
      originalAttrMap.set(el, saved);
    }
    if (saved[attr] === undefined) {
      saved[attr] = el.getAttribute(attr);
    }
    const next = lang === 'en' ? saved[attr] : translatePhrase(saved[attr], lang);
    if (el.getAttribute(attr) !== next) {
      el.setAttribute(attr, next);
    }
  }
}

function translateSubtree(root, lang) {
  if (!root) return;
  if (root.nodeType === 3) {
    translateTextNode(root, lang);
    return;
  }
  if (root.nodeType !== 1) return;

  translateAttributes(root, lang);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === 3) {
      translateTextNode(current, lang);
    } else if (current.nodeType === 1) {
      translateAttributes(current, lang);
    }
    current = walker.nextNode();
  }
}

export function DomTranslator() {
  const lang = useLanguageStore((s) => s.lang);

  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;

    let applying = false;
    const apply = (target = root) => {
      if (applying) return;
      applying = true;
      observer.disconnect();
      try {
        translateSubtree(target, lang);
      } finally {
        observer.observe(root, { childList: true, subtree: true, characterData: true });
        applying = false;
      }
    };

    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      // Only re-translate newly added subtrees when non-English is active
      if (lang === 'en') return;
      applying = true;
      observer.disconnect();
      try {
        for (const m of mutations) {
          if (m.type === 'childList') {
            for (const added of m.addedNodes) {
              translateSubtree(added, lang);
            }
          } else if (m.type === 'characterData') {
            translateTextNode(m.target, lang);
          }
        }
      } finally {
        observer.observe(root, { childList: true, subtree: true, characterData: true });
        applying = false;
      }
    });

    // Run immediately on language change (covers every visible component on screen)
    apply(root);
    // Catch Framer Motion AnimatePresence, React.lazy chunks & TiDB async data renders smoothly
    const t1 = setTimeout(() => apply(root), 150);
    const t2 = setTimeout(() => apply(root), 550);
    const t3 = setTimeout(() => apply(root), 1200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      observer.disconnect();
    };
  }, [lang]);

  return null;
}
