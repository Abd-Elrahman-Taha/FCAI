/**
 * React-Safe Full-DOM Arabic Translator
 *
 * When language === 'ar', translates visible UI text nodes and element attributes
 * (placeholder, title, aria-label) across all pages, heroes, portals, modals, and toasts
 * while keeping layout direction fixed (LTR, zero mirror flip).
 *
 * Tracks `lastTranslatedMap` so React-reused DOM Text nodes (like PageHead titles and
 * Hero headings across route changes) are always re-captured and translated instantly.
 */

import React, { useEffect } from 'react';
import { useUI } from '../context/UIContext';
import { translateTextToArabic } from './arDictionary';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'PRE', 'SVG', 'TEXTAREA']);
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;

const originalTextMap = new WeakMap<Text, string>();
const lastTranslatedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Partial<Record<(typeof ATTRS)[number], string>>>();
const lastTranslatedAttrMap = new WeakMap<Element, Partial<Record<(typeof ATTRS)[number], string>>>();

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

  // If React updated an existing reused DOM Text node with new text, refresh the saved English source!
  const prevTranslated = lastTranslatedTextMap.get(node);
  if (!originalTextMap.has(node) || (prevTranslated !== undefined && currentVal !== prevTranslated)) {
    originalTextMap.set(node, currentVal);
  }

  const sourceText = originalTextMap.get(node)!;
  const translated = translateTextToArabic(sourceText);
  lastTranslatedTextMap.set(node, translated);
  if (translated !== currentVal) {
    node.nodeValue = translated;
  }
}

function restoreTextNode(node: Text): void {
  const original = originalTextMap.get(node);
  if (original !== undefined) {
    const prevTranslated = lastTranslatedTextMap.get(node);
    // Only restore if React hasn't replaced it with unrelated text
    if (node.nodeValue === prevTranslated && node.nodeValue !== original) {
      node.nodeValue = original;
    }
    lastTranslatedTextMap.delete(node);
  }
}

function translateElementAttrs(el: Element): void {
  if (SKIP_TAGS.has(el.tagName) || el.getAttribute('data-no-translate') === 'true') return;
  let saved = originalAttrMap.get(el);
  let lastSaved = lastTranslatedAttrMap.get(el);
  for (const attr of ATTRS) {
    const val = el.getAttribute(attr);
    if (!val || !val.trim()) continue;
    if (!saved) {
      saved = {};
      originalAttrMap.set(el, saved);
    }
    if (!lastSaved) {
      lastSaved = {};
      lastTranslatedAttrMap.set(el, lastSaved);
    }
    if (saved[attr] === undefined || (lastSaved[attr] !== undefined && val !== lastSaved[attr])) {
      saved[attr] = val;
    }
    const translated = translateTextToArabic(saved[attr]!);
    lastSaved[attr] = translated;
    if (translated !== val) {
      el.setAttribute(attr, translated);
    }
  }
}

function restoreElementAttrs(el: Element): void {
  const saved = originalAttrMap.get(el);
  const lastSaved = lastTranslatedAttrMap.get(el);
  if (!saved) return;
  for (const attr of ATTRS) {
    const orig = saved[attr];
    if (orig !== undefined && el.getAttribute(attr) === lastSaved?.[attr] && el.getAttribute(attr) !== orig) {
      el.setAttribute(attr, orig);
    }
  }
  lastTranslatedAttrMap.delete(el);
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

    let applying = false;
    const sweepAll = () => {
      if (!document.body) return;
      applying = true;
      walkSubtree(document.body, 'translate');
      applying = false;
    };

    // Translate existing DOM immediately + after Framer Motion / async mount frame
    sweepAll();
    const initTimer = window.setTimeout(sweepAll, 120);

    const pendingNodes = new Set<Node>();
    let rafId: number | null = null;

    const flush = () => {
      rafId = null;
      if (pendingNodes.size === 0) return;
      applying = true;
      for (const node of pendingNodes) {
        if (node.isConnected) {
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

    // Re-sweep cleanly on hash route transitions (including after 220ms AnimatePresence exit/enter)
    const hashTimers: number[] = [];
    const clearHashTimers = () => {
      while (hashTimers.length > 0) {
        const id = hashTimers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
    };
    const onHashChange = () => {
      clearHashTimers();
      window.requestAnimationFrame(sweepAll);
      hashTimers.push(window.setTimeout(sweepAll, 140));
      hashTimers.push(window.setTimeout(sweepAll, 320));
      hashTimers.push(window.setTimeout(sweepAll, 650));
    };
    window.addEventListener('hashchange', onHashChange);

    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', onHashChange);
      window.clearTimeout(initTimer);
      clearHashTimers();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  return null;
};
