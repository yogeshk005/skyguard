import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

const TOKEN_RE =
  /(#.*$|\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|from|export|default|const|let|var|function|return|if|else|elif|for|while|in|of|try|except|catch|finally|raise|throw|new|class|def|async|await|with|as|pass|break|continue|True|False|None|true|false|null|undefined|useEffect|useState|useMemo|useRef|useCallback)\b|\b\d+(?:\.\d+)?\b)/gm;

function highlightLine(lineText) {
  if (!lineText) return ' ';
  const parts = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match;
  let key = 0;

  while ((match = TOKEN_RE.exec(lineText)) !== null) {
    if (match.index > lastIndex) {
      parts.push(lineText.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = 'tok-kw';
    if (token.startsWith('#') || token.startsWith('//')) {
      cls = 'tok-comment';
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      cls = 'tok-str';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    }
    parts.push(
      <span key={key++} className={cls}>
        {token}
      </span>
    );
    lastIndex = TOKEN_RE.lastIndex;
  }

  if (lastIndex < lineText.length) {
    parts.push(lineText.slice(lastIndex));
  }
  return parts;
}

/**
 * Renders a syntax-highlighted code snippet with line numbers, clean line-wrapping
 * by default (zero horizontal scrollbar clutter), optional horizontal pan controls,
 * and an animated spotlight highlight on the offending line.
 */
export function CodePreview({ snippet, targetLine }) {
  const [wrapLines, setWrapLines] = useState(true);
  const scrollerRef = useRef(null);

  if (!snippet) {
    return (
      <div className="code-empty">No source snippet was supplied for this finding.</div>
    );
  }

  const rawLines = snippet.replace(/\r\n/g, '\n').split('\n');
  const parsed = rawLines.map((line, index) => {
    const prefixed = line.match(/^\s*(\d+)\s*[|:]\s?(.*)$/);
    if (prefixed) {
      return {
        num: Number(prefixed[1]),
        code: prefixed[2],
      };
    }
    const base = targetLine
      ? Math.max(1, targetLine - Math.floor(rawLines.length / 2))
      : 1;
    return {
      num: base + index,
      code: line,
    };
  });

  const hasExactTarget =
    targetLine && parsed.some((item) => item.num === targetLine);

  function panBy(delta) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <div className="code-shell">
      <div className="code-shell-bar">
        <span className="mono">
          {targetLine ? `SPOTLIGHT · LINE ${targetLine}` : 'SOURCE CONTEXT'}
        </span>
        <div className="code-shell-controls">
          {!wrapLines && (
            <>
              <button
                type="button"
                className="code-pan-btn"
                onClick={() => panBy(-140)}
                title="Pan left"
              >
                ←
              </button>
              <button
                type="button"
                className="code-pan-btn"
                onClick={() => panBy(140)}
                title="Pan right"
              >
                →
              </button>
            </>
          )}
          <button
            type="button"
            className={`code-pan-btn ${wrapLines ? 'active' : ''}`}
            onClick={() => setWrapLines((v) => !v)}
          >
            {wrapLines ? 'Wrapped' : 'Pan mode'}
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className={`code-preview ${wrapLines ? 'is-wrapped' : 'is-panned'}`}
        role="region"
        aria-label="Source code context"
      >
        {parsed.map((row, idx) => {
          const isTarget = hasExactTarget ? row.num === targetLine : false;
          return (
            <div
              key={`${row.num}-${idx}`}
              className={`code-line ${isTarget ? 'is-target' : ''}`}
            >
              {isTarget && (
                <motion.span
                  className="code-spotlight-bar"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
              <span className="code-ln mono" aria-hidden="true">
                {row.num}
              </span>
              <span className="code-src mono">{highlightLine(row.code)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
