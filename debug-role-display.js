/**
 * Debug script to investigate topbar role display differences between pages
 * Run this in browser console on both /dashboard and /dashboard/harvest pages
 */

// Function to debug role display issue
function debugRoleDisplay() {
  console.log('=== TOPBAR ROLE DISPLAY DEBUG ===');
  
  // Check if we're in React DevTools environment
  const isReactDevTools = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  console.log('React DevTools available:', !!isReactDevTools);
  
  // Get current pathname
  console.log('Current pathname:', window.location.pathname);
  
  // Check for auth context in window
  console.log('Window keys containing auth:', Object.keys(window).filter(k => k.toLowerCase().includes('auth')));
  
  // Look for React fiber to access component state
  const appElement = document.querySelector('#__next') || document.querySelector('[data-reactroot]');
  if (appElement && appElement._reactInternalFiber) {
    console.log('React fiber found, analyzing...');
    
    // Try to find auth context
    const findAuthContext = (fiber) => {
      if (!fiber) return null;
      
      if (fiber.type && fiber.type.displayName === 'AuthProvider') {
        return fiber.stateNode || fiber.memoizedState;
      }
      
      // Check children
      let child = fiber.child;
      while (child) {
        const result = findAuthContext(child);
        if (result) return result;
        child = child.sibling;
      }
      
      return null;
    };
    
    const authContext = findAuthContext(appElement._reactInternalFiber);
    if (authContext) {
      console.log('Auth context found:', authContext);
    }
  }
  
  // Check for user data in local/session storage
  console.log('LocalStorage auth keys:', Object.keys(localStorage).filter(k => k.includes('auth') || k.includes('user')));
  console.log('SessionStorage auth keys:', Object.keys(sessionStorage).filter(k => k.includes('auth') || k.includes('user')));
  
  // Check cookies
  const cookies = document.cookie.split(';').map(c => c.trim()).filter(c => c.includes('auth') || c.includes('session'));
  console.log('Auth cookies:', cookies);
  
  // Try to access Topbar component data through DOM
  const topbarElements = document.querySelectorAll('[class*="topbar"], [class*="header"], header');
  console.log('Topbar elements found:', topbarElements.length);
  
  topbarElements.forEach((el, i) => {
    console.log(`Topbar element ${i}:`, {
      className: el.className,
      innerText: el.innerText?.substring(0, 100),
      childCount: el.children.length
    });
  });
  
  // Look for role display elements
  const roleElements = document.querySelectorAll('[class*="role"], [class*="badge"], .text-xs');
  console.log('Potential role display elements:', roleElements.length);
  
  roleElements.forEach((el, i) => {
    if (el.innerText?.includes('Mandor') || el.innerText?.includes('MANDOR')) {
      console.log(`Role element ${i}:`, {
        tagName: el.tagName,
        className: el.className,
        innerText: el.innerText,
        parentElement: el.parentElement?.className
      });
    }
  });
  
  // Check for any visible differences in role display
  const textElements = Array.from(document.querySelectorAll('*')).filter(el => 
    el.innerText && (el.innerText.includes('Mandor') || el.innerText.includes('MANDOR'))
  );
  
  console.log('Elements containing Mandor text:', textElements.map(el => ({
    tagName: el.tagName,
    className: el.className,
    innerText: el.innerText.trim(),
    computedStyle: {
      color: getComputedStyle(el).color,
      fontSize: getComputedStyle(el).fontSize,
      fontWeight: getComputedStyle(el).fontWeight
    }
  })));
  
  // Try to access Apollo Client cache for user data
  if (window.__APOLLO_CLIENT__) {
    console.log('Apollo Client found, checking cache...');
    try {
      const cache = window.__APOLLO_CLIENT__.cache;
      console.log('Apollo cache extract:', cache.extract());
    } catch (e) {
      console.log('Could not access Apollo cache:', e.message);
    }
  }
  
  return {
    pathname: window.location.pathname,
    timestamp: new Date().toISOString(),
    message: 'Debug completed - check console output above'
  };
}

// Run the debug function
const result = debugRoleDisplay();
console.log('Debug result:', result);

// Also provide a function to call manually
window.debugRoleDisplay = debugRoleDisplay;
console.log('Function available as window.debugRoleDisplay()');