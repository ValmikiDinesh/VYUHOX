import React from 'react';

/**
 * renderSafeIcon - Universal Executive Safe Icon Renderer
 * 
 * Safely renders icons across the entire platform, handling:
 * 1. Instantiated JSX element: <Sparkles size={16} /> (cloned with merged props if supplied)
 * 2. React component function: function Sparkles(props) { ... } -> React.createElement(icon, props)
 * 3. React.forwardRef object (all Lucide-React icons): { $$typeof, render } -> React.createElement(icon, props)
 * 4. React.memo object: { $$typeof, type } -> React.createElement(icon, props)
 * 5. String or Number primitives
 * 6. null / undefined -> returns null without throwing React children validation crashes
 */
export function renderSafeIcon(icon, props = {}) {
  if (!icon) return null;

  // Case 1: Already an instantiated React element (<Icon />)
  if (React.isValidElement(icon)) {
    return Object.keys(props).length > 0 ? React.cloneElement(icon, props) : icon;
  }

  // Case 2: Component function OR forwardRef/memo object (Lucide icons, etc.)
  if (
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && icon.$$typeof)
  ) {
    try {
      return React.createElement(icon, props);
    } catch (e) {
      console.warn('[renderSafeIcon] Failed to instantiate icon component:', e);
      return null;
    }
  }

  // Case 3: Primitive string or number
  if (typeof icon === 'string' || typeof icon === 'number') {
    return icon;
  }

  return null;
}

export default renderSafeIcon;
