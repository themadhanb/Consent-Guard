/**
 * ConsentGuard - Content Script
 * 
 * This script runs on every webpage and:
 * 1. Detects if the page is a privacy policy/terms page
 * 2. Extracts and analyzes the policy text
 * 3. Highlights risky sentences on the page
 * 4. Communicates with background script and popup
 */

// Import analyzer functions (in extension context, we'll load it as a module)
// For now, we'll include the analyzer logic inline or load it separately

let analysisResult = null;
let highlightedElements = [];

/**
 * Initialize the content script
 */
function init() {
  // Check if this is a policy page
  const isPolicy = isPolicyPage(document, window.location.href);
  
  if (isPolicy) {
    console.log('ConsentGuard: Privacy policy page detected');
    
    // Extract and analyze the policy
    analyzeCurrentPage();
    
    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'getAnalysis') {
        sendResponse({ analysis: analysisResult });
      } else if (request.action === 'highlightRisks') {
        highlightRiskySentences(analysisResult);
        sendResponse({ success: true });
      } else if (request.action === 'clearHighlights') {
        clearHighlights();
        sendResponse({ success: true });
      }
      return true; // Keep channel open for async response
    });
  } else {
    // Not a policy page, but still listen for messages
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'getAnalysis') {
        sendResponse({ analysis: null, message: 'Not a privacy policy page' });
      }
      return true;
    });
  }
}

/**
 * Detects if current page is likely a privacy policy or terms page
 */
function isPolicyPage(document, url) {
  const urlPatterns = [
    /privacy/i,
    /terms/i,
    /legal/i,
    /policy/i,
    /agreement/i,
    /conditions/i
  ];
  
  const urlMatch = urlPatterns.some(pattern => pattern.test(url));
  
  const title = document.title || '';
  const titlePatterns = [
    /privacy/i,
    /terms/i,
    /legal/i,
    /policy/i
  ];
  
  const titleMatch = titlePatterns.some(pattern => pattern.test(title));
  
  const bodyText = document.body ? (document.body.innerText || '').toLowerCase() : '';
  const contentIndicators = [
    'privacy policy',
    'terms of service',
    'terms and conditions',
    'data collection',
    'personal information',
    'we collect',
    'we use your data'
  ];
  
  const contentMatch = contentIndicators.some(indicator => 
    bodyText.includes(indicator)
  );
  
  const matchCount = [urlMatch, titleMatch, contentMatch].filter(Boolean).length;
  return matchCount >= 2 || (urlMatch && contentMatch);
}

/**
 * Extracts and cleans text from the DOM
 */
function extractPolicyText(document) {
  const contentSelectors = [
    'main',
    'article',
    '[role="main"]',
    '.privacy-policy',
    '.privacy',
    '.terms',
    '.terms-of-service',
    '#privacy-policy',
    '#privacy',
    '#terms',
    '.content',
    '.policy-content',
    '.legal-content'
  ];
  
  let text = '';
  
  for (const selector of contentSelectors) {
    const element = document.querySelector(selector);
    if (element) {
      text = element.innerText || element.textContent || '';
      if (text.length > 500) {
        break;
      }
    }
  }
  
  if (text.length < 500) {
    const body = document.body;
    if (body) {
      text = body.innerText || body.textContent || '';
    }
  }
  
  return cleanText(text);
}

/**
 * Cleans extracted text
 */
function cleanText(text) {
  if (!text) return '';
  text = text.replace(/\s+/g, ' ');
  text = text.replace(/\b(cookie|privacy|terms|home|about|contact)\s+(policy|settings|preferences)\b/gi, '');
  text = text.trim();
  return text;
}

/**
 * Analyzes the current page
 */
async function analyzeCurrentPage() {
  try {
    // Load analyzer script
    const text = extractPolicyText(document);
    
    if (text.length < 100) {
      console.log('ConsentGuard: Insufficient text to analyze');
      return;
    }
    
    // Send text to background script for analysis
    // (Background script will use analyzer.js)
    chrome.runtime.sendMessage(
      { action: 'analyzePolicy', text: text, url: window.location.href },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('ConsentGuard: Error communicating with background script', chrome.runtime.lastError);
          return;
        }
        
        if (response && response.analysis) {
          analysisResult = response.analysis;
          analysisResult.url = window.location.href;
          analysisResult.timestamp = Date.now();
          
          // Automatically highlight risks
          highlightRiskySentences(analysisResult);
          
          // Notify popup if it's open
          chrome.runtime.sendMessage({ action: 'analysisComplete', analysis: analysisResult });
        } else if (response && response.error) {
          console.error('ConsentGuard: Analysis error', response.error);
        }
      }
    );
  } catch (error) {
    console.error('ConsentGuard: Error analyzing page', error);
  }
}

/**
 * Highlights risky sentences on the page
 */
function highlightRiskySentences(analysis) {
  if (!analysis || !analysis.clauses || analysis.clauses.length === 0) {
    return;
  }
  
  clearHighlights();
  
  // Get all text nodes and elements
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );
  
  const textNodes = [];
  let node;
  while (node = walker.nextNode()) {
    if (node.textContent.trim().length > 20) {
      textNodes.push(node);
    }
  }
  
  // For each risky clause, try to find and highlight matching sentences
  for (const clause of analysis.clauses) {
    const sentence = clause.sentence.toLowerCase();
    const words = sentence.split(/\s+/).filter(w => w.length > 3).slice(0, 5); // Get key words
    
    // Find text nodes containing these words
    for (const textNode of textNodes) {
      const nodeText = textNode.textContent.toLowerCase();
      
      // Check if this node contains key words from the risky sentence
      const matches = words.filter(word => nodeText.includes(word));
      
      if (matches.length >= 2) { // At least 2 key words match
        highlightElement(textNode.parentElement, clause);
        break; // Only highlight once per clause
      }
    }
  }
}

/**
 * Highlights a DOM element with risk information
 */
function highlightElement(element, clause) {
  if (!element || highlightedElements.includes(element)) {
    return;
  }
  
  // Create highlight style
  const severityColors = {
    'high': '#ff4444',
    'medium': '#ffaa00',
    'low': '#ffdd00'
  };
  
  const color = severityColors[clause.severity] || '#ffaa00';
  
  // Store original styles
  const originalBg = element.style.backgroundColor;
  const originalBorder = element.style.border;
  const originalPadding = element.style.padding;
  
  // Apply highlight
  element.style.backgroundColor = color + '40'; // 40 = 25% opacity in hex
  element.style.borderLeft = `4px solid ${color}`;
  element.style.paddingLeft = '8px';
  element.style.transition = 'all 0.3s ease';
  
  // Add tooltip on hover
  element.title = `⚠️ ${clause.categoryName}`;
  element.style.cursor = 'help';
  
  // Store for cleanup
  highlightedElements.push({
    element: element,
    originalStyles: {
      backgroundColor: originalBg,
      border: originalBorder,
      padding: originalPadding,
      title: element.title
    }
  });
}

/**
 * Clears all highlights from the page
 */
function clearHighlights() {
  for (const highlight of highlightedElements) {
    if (highlight.element && highlight.element.parentNode) {
      highlight.element.style.backgroundColor = highlight.originalStyles.backgroundColor;
      highlight.element.style.border = highlight.originalStyles.border;
      highlight.element.style.padding = highlight.originalStyles.padding;
      highlight.element.title = highlight.originalStyles.title;
      highlight.element.style.cursor = '';
    }
  }
  highlightedElements = [];
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Re-analyze if page content changes (for SPAs)
let lastUrl = window.location.href;
const observer = new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    setTimeout(init, 1000); // Wait a bit for content to load
  }
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

