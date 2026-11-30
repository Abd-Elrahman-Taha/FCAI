/**
 * React-Safe Full-DOM Arabic Translator
 *
 * When language === 'ar', translates visible UI text nodes and element attributes
 * (placeholder, title, aria-label) across all pages, portals, modals, and toasts
 * using our curated university Arabic dictionary.
 *
 * When switching back to 'en', cleanly restores every original English string
 * from WeakMaps without touching user input values or React node identities.
 */

import React, { useEffect } from 'react';
import { useUI } from '../context/UIContext';
import { translateTextToArabic } from './arDictionary';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'TEXTAREA']);
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;

const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Partial<Record<(typeof ATTRS)[number], string>>>();

function isInsideSkipped(node: Node): boolean {
  let curr: Node | null = node.parentNode;
  while (curr && curr.nodeType === Node.ELEMENT_NODE) {
    const el = curr as Element;
    if (SKIP_TAGS.has(el.tagName) || el.getAttribute('data-no-translate') === 'true') {
      return true;
    }
    curr = el.parentNode;
  }
  return false;
}

function translateTextNode(node: Text): void {
  if (isInsideSkipped(node)) return;
  const currentVal = node.nodeValue;
  if (!currentVal || !currentVal.trim()) return;

  if (!originalTextMap.has(node)) {
    originalTextMap.set(node, currentVal);
  }
  const sourceText = originalTextMap.get(node)!;
  const translated = translateTextToArabic(sourceText);
  if (translated !== currentVal) {
    node.nodeValue = translated;
  }
}

function restoreTextNode(node: Text): void {
  const original = originalTextMap.get(node);
  if (original !== undefined && node.nodeValue !== original) {
    node.nodeValue = original;
  }
}

function translateElementAttrs(el: Element): void {
  if (SKIP_TAGS.has(el.tagName) || el.getAttribute('data-no-translate') === 'true') return;
  let saved = originalAttrMap.get(el);
  for (const attr of ATTRS) {
    const val = el.getAttribute(attr);
    if (!val || !val.trim()) continue;
    if (!saved) {
      saved = {};
      originalAttrMap.set(el, saved);
    }
    if (saved[attr] === undefined) {
      saved[attr] = val;
    }
    const translated = translateTextToArabic(saved[attr]!);
    if (translated !== val) {
      el.setAttribute(attr, translated);
    }
  }
}

function restoreElementAttrs(el: Element): void {
  const saved = originalAttrMap.get(el);
  if (!saved) return;
  for (const attr of ATTRS) {
    const orig = saved[attr];
    if (orig !== undefined && el.getAttribute(attr) !== orig) {
      el.setAttribute(attr, orig);
    }
  }
}

function walkSubtree(root: Node, mode: 'translate' | 'restore'): void {
  if (root.nodeType === Node.TEXT_NODE) {
    if (mode === 'translate') translateTextNode(root as Text);
    else restoreTextNode(root as Text);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) return;

  const el = root as Element;
  if (mode === 'translate') translateElementAttrs(el);
  else restoreElementAttrs(el);

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      if (mode === 'translate') translateTextNode(current as Text);
      else restoreTextNode(current as Text);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      if (mode === 'translate') translateElementAttrs(current as Element);
      else restoreElementAttrs(current as Element);
    }
    current = walker.nextNode();
  }
}

export const AutoArabicTranslator: React.FC = () => {
  const { language } = useUI();

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;

    if (language === 'en') {
      walkSubtree(document.body, 'restore');
      return;
    }

    // Translate existing DOM immediately
    let applying = true;
    walkSubtree(document.body, 'translate');
    applying = false;

    const pendingNodes = new Set<Node>();
    let rafId: number | null = null;

    const flush = () => {
      rafId = null;
      if (pendingNodes.size === 0) return;
      applying = true;
      for (const node of pendingNodes) {
        if (node.isConnected) {
          if (node.nodeType === Node.TEXT_NODE) {
            // If React updated the text content dynamically with new English text, refresh its saved source
            const txt = node as Text;
            const val = txt.nodeValue ?? '';
            if (val.trim() && !/[\u0600-\u06FF]/.test(val)) {
              originalTextMap.set(txt, val);
            }
          }
          walkSubtree(node, 'translate');
        }
      }
      pendingNodes.clear();
      applying = false;
    };

    const observer = new MutationObserver(mutations => {
      if (applying) return;
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target) {
          pendingNodes.add(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach(n => pendingNodes.add(n));
        } else if (m.type === 'attributes' && m.target) {
          pendingNodes.add(m.target);
        }
      }
      if (pendingNodes.size > 0 && rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  return null;
};
