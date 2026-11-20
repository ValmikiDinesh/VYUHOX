import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * ViewTabsBar
 * Sleek executive segmented multi-view switcher with active pill indicator.
 * Renders icons safely via renderSafeIcon.
 */
export const ViewTabsBar = ({
  tabs = [],
  activeTab = '',
  onChange = () => {},
  className = '',
  size = 'md',
}) => {
  if (!Array.isArray(tabs) || tabs.length === 0) return null;

  const sizeClasses = {
    sm: 'text-xs py-1 px-2.5 gap-1.5',
    md: 'text-xs py-1.5 px-3 gap-2',
    lg: 'text-sm py-2 px-4 gap-2.5',
  };

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl bg-[#0B101B]/90 border border-white/[0.08] backdrop-blur-md overflow-x-auto max-w-full ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative flex items-center font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer select-none ${sizeClasses[size] || sizeClasses.md} ${
              isActive
                ? 'bg-gradient-to-r from-indigo-500/20 to-violet-500/20 text-indigo-300 border border-indigo-500/30 shadow-[0_0_12px_rgba(99,102,241,0.25)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            {tab.icon && renderSafeIcon(tab.icon, {
              className: `w-4 h-4 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`
            })}

            <span>{tab.label}</span>

            {typeof tab.count === 'number' && (
              <span
                className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${
                  isActive
                    ? 'bg-indigo-500/30 text-indigo-200'
                    : 'bg-white/[0.06] text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            )}

            {tab.badge && (
              <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ViewTabsBar;
