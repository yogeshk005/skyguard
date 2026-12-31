import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icons } from '../icons.jsx';
import { CodePreview } from '../codeHighlight.jsx';
import { SPRING_SNAPPY } from '../motion/variants.js';

export function SlideInspector({
  selected,
  detailTab,
  setDetailTab,
  aiBusy,
  aiError,
  aiProviders,
  findingAction,
  updateStatus,
  copyText,
  onClose,
  findings,
  counts,
  topHotspots,
  onFilterFile,
  onJumpHighPriority,
}) {
  const sev = (selected?.severity || 'low').toLowerCase();
  const stat = (selected?.status || 'open').toLowerCase();

  return (
    <aside
      className={`workbench-detail-pane ${selected ? 'drawer-open' : ''}`}
      aria-label="Finding investigation"
    >
      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div
            key={selected.id}
            className="detail-canvas"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <div className="detail-top-bar">
              <div className="detail-top-row">
                <div className="detail-badges">
                  <span className={`sev-badge sev-${sev}`}>
                    <span className={`severity-dot ${sev}`} />
                    {selected.severity}
                  </span>
                  <span className="cat-badge">
                    {(selected.category || 'STATIC_ANALYSIS').replaceAll('_', ' ')}
                  </span>
                  <span className={`stat-badge stat-${stat}`}>
                    {selected.status}
                  </span>
                </div>

                <div className="detail-controls">
                  <select
                    id="finding-status"
                    className="detail-status-select"
                    aria-label="Issue status"
                    value={selected.status}
                    onChange={(e) => updateStatus(e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="fixed">Fixed</option>
                    <option value="ignored">Ignored</option>
                  </select>
                  <button
                    type="button"
                    className="icon-button detail-mobile-close"
                    aria-label="Close investigation"
                    onClick={onClose}
                  >
                    <Icons.Close size={14} />
                  </button>
                </div>
              </div>

              <h3 className="detail-title">{selected.title}</h3>

              <div className="detail-location-bar">
                <span className="mono">
                  {selected.file_path || 'Unknown file'}
                  {selected.line ? `:${selected.line}` : ''}
                  {selected.column_no ? `:${selected.column_no}` : ''}
                </span>
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() =>
                    copyText(
                      `${selected.file_path || ''}${
                        selected.line ? `:${selected.line}` : ''
                      }`,
                      'File path copied'
                    )
                  }
                >
                  <Icons.Copy size={12} />
                  <span>Copy path</span>
                </button>
              </div>
            </div>

            <div className="detail-tabs" role="tablist">
              <div className="detail-tab-list">
                {[
                  { id: 'code', label: 'Code & AI Analysis' },
                  { id: 'raw', label: 'Raw Analyzer' },
                  ...(selected.category === 'RUNTIME_ERROR' && selected.code_snippet
                    ? [{ id: 'trace', label: 'Stack Trace' }]
                    : []),
                ].map((tab) => {
                  const active = detailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`detail-tab ${active ? 'active' : ''}`}
                      onClick={() => setDetailTab(tab.id)}
                    >
                      <span>{tab.label}</span>
                      {active && (
                        <motion.span
                          layoutId="detail-tab-underline"
                          className="tab-underline"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="analyzer-tag mono">
                {selected.analyzer || 'SkyGuard'}
              </span>
            </div>

            <div className="detail-tab-body">
              {detailTab === 'code' && (
                <>
                  <div className="detail-message-box">{selected.message}</div>

                  <div className="detail-ai-toolbar">
                    <button
                      type="button"
                      className="button button-primary button-sm"
                      disabled={Boolean(aiBusy)}
                      onClick={() => findingAction('explain', 'explanation')}
                    >
                      <Icons.Sparkles size={13} />
                      <span>
                        {aiBusy === 'explain' ? 'Analyzing…' : 'Explain with AI'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={Boolean(aiBusy)}
                      onClick={() => findingAction('suggest-fix', 'suggested_fix')}
                    >
                      <Icons.Wrench size={13} />
                      <span>
                        {aiBusy === 'suggest-fix'
                          ? 'Generating diff…'
                          : 'Suggested fix'}
                      </span>
                    </button>
                  </div>

                  {aiError && (
                    <div className="ai-error" role="alert">
                      {aiError}
                    </div>
                  )}
                  {aiBusy && (
                    <div className="ai-paused" role="status">
                      <span className="spinner" />
                      <span>
                        Sending this finding and source context to the configured
                        assistant…
                      </span>
                    </div>
                  )}

                  <CodePreview
                    snippet={selected.code_snippet}
                    targetLine={selected.line}
                  />

                  {selected.explanation && (
                    <div style={{ marginTop: 14 }}>
                      <div className="section-label">
                        <span>AI Explanation</span>
                        {aiProviders.explanation && (
                          <span>{aiProviders.explanation}</span>
                        )}
                      </div>
                      <div className="ai-output">{selected.explanation}</div>
                    </div>
                  )}

                  {selected.suggested_fix && (
                    <div style={{ marginTop: 14 }}>
                      <div className="section-label">
                        <span>Suggested unified diff</span>
                        <button
                          type="button"
                          className="button button-ghost button-sm"
                          onClick={() =>
                            copyText(selected.suggested_fix, 'Diff copied')
                          }
                        >
                          <Icons.Copy size={12} />
                          <span>Copy diff</span>
                        </button>
                      </div>
                      <pre className="ai-output ai-diff mono">
                        <code>{selected.suggested_fix}</code>
                      </pre>
                      <small className="ai-note">
                        Review this patch before applying it. SkyGuard does not modify
                        your project files.
                      </small>
                    </div>
                  )}
                </>
              )}

              {detailTab === 'raw' && (
                <pre className="raw-pre">
                  {JSON.stringify(
                    {
                      id: selected.id,
                      analyzer: selected.analyzer || 'SkyGuard',
                      category: selected.category,
                      severity: selected.severity,
                      status: selected.status,
                      title: selected.title,
                      file_path: selected.file_path,
                      line: selected.line,
                      column_no: selected.column_no,
                      message: selected.message,
                    },
                    null,
                    2
                  )}
                </pre>
              )}

              {detailTab === 'trace' && (
                <pre className="code-block">
                  <code>{selected.code_snippet}</code>
                </pre>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="empty-triage"
            className="triage-overview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <div className="triage-hero">
              <div className="eyebrow">FINDING DETAILS</div>
              <h3>Select a finding to inspect</h3>
              <p>
                Choose an issue from the list to inspect its source context, review
                analyzer output, or request an AI explanation and patch.
              </p>
              {findings.length > 0 && (
                <button
                  type="button"
                  className="button button-primary button-sm"
                  onClick={onJumpHighPriority}
                >
                  <span>
                    {counts.urgent > 0
                      ? 'Jump to High Priority issue'
                      : 'Inspect first finding'}
                  </span>
                  <Icons.ArrowRight size={13} />
                </button>
              )}
            </div>

            {topHotspots.length > 0 && (
              <div className="hotspots-card">
                <div className="hotspots-head">
                  FILES WITH MOST OPEN FINDINGS
                </div>
                {topHotspots.map(([filePath, count]) => (
                  <button
                    key={filePath}
                    type="button"
                    className="hotspot-row"
                    onClick={() => onFilterFile(filePath)}
                  >
                    <span className="mono">{filePath}</span>
                    <span className="cat-badge tabular">{count} open</span>
                  </button>
                ))}
              </div>
            )}

            <div className="shortcut-hints">
              <div className="shortcut-hint-item">
                <span className="kbd">↑</span>
                <span className="kbd">↓</span>
                <span>Navigate</span>
              </div>
              <div className="shortcut-hint-item">
                <span className="kbd">F</span>
                <span>Mark Fixed</span>
              </div>
              <div className="shortcut-hint-item">
                <span className="kbd">/</span>
                <span>Search</span>
              </div>
              <div className="shortcut-hint-item">
                <span className="kbd">⌘K</span>
                <span>Command</span>
              </div>
              <div className="shortcut-hint-item">
                <span className="kbd">Esc</span>
                <span>Clear</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
